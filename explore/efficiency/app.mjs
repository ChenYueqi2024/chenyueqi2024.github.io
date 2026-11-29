import {GiB,kvBytes,decodeBudget,allocation,vocab,speculate,nextToken} from './model.mjs';
const $=id=>document.getElementById(id),n=id=>Number($(id).value),f=(v,d=2)=>v.toLocaleString('zh-CN',{maximumFractionDigits:d,minimumFractionDigits:d});
function roof(){
 const r=decodeBudget({weightBits:n('weight-bits'),batch:n('batch'),tokens:n('context'),heads:n('roof-heads')});
 $('batch-value').textContent=n('batch');$('context-value').textContent=n('context').toLocaleString();
 $('compute-ms').textContent=f(r.computeMs)+' ms';$('memory-ms').textContent=f(r.memoryMs)+' ms';
 const max=Math.max(r.computeMs,r.memoryMs);$('compute-bar').style.width=r.computeMs/max*100+'%';$('memory-bar').style.width=r.memoryMs/max*100+'%';
 $('roof-result').textContent=`这组假设下，${r.memoryMs>r.computeMs?'搬运数据':'计算'}给出的时间下界更大。一步至少 ${f(r.stepMs)} ms，每条请求产生 1 个 token；批次总吞吐上限约 ${f(r.tokensPerSecond,0)} token/s。`;
 $('roof-detail').textContent=`本步权重读取 ${f(r.weights/GiB)} GiB，历史 KV 读取 ${f(r.kv/GiB)} GiB；计算量 ${f(r.flops/1e9)} GFLOP。假定有效算力 100 TFLOP/s、有效带宽 1000 GB/s（十进制），权重每批只读一遍。`;
}
function cache(){
 const tokens=n('kv-context'),batch=n('kv-batch'),heads=n('kv-heads'),bits=n('kv-bits'),keep=n('kv-keep');
 const kv=kvBytes({tokens,batch,heads,bits,keep}),baseline=kvBytes({tokens,batch,heads:32}),weights=7e9*4/8,reserve=2*GiB,available=24*GiB-weights-reserve;
 $('kv-context-value').textContent=tokens.toLocaleString();$('kv-batch-value').textContent=batch;
 $('kv-total').textContent=f(kv/GiB)+' GiB';$('kv-saved').textContent=f((1-kv/baseline)*100,1)+'%';
 $('kv-capacity').textContent=Math.floor(available/(kv/batch))+' 条';
 $('kv-fit').textContent=kv<=available?'容量账本：可容纳当前批次':'容量账本：当前批次超出预算';
 $('kv-fit').classList.toggle('over',kv>available);
 $('kv-formula').textContent=`2 × 32 层 × ${heads} 个 KV 头 × 128 维 × ${Math.ceil(tokens*keep).toLocaleString()} token × ${batch} 条 × ${bits}/8 字节 = ${f(kv/GiB)} GiB`;
 $('kv-note').textContent=`对照是同一上下文与批次下的 32 头、16 bit、完整 KV：${f(baseline/GiB)} GiB。24 GiB 显存扣除 7B 的 4 bit 权重有效载荷（${f(weights/GiB)} GiB）与假设的 2 GiB 其他开销。并发容量只是该账本下的整数上界。`;
}
function pages(){
 const lengths=$('workload').value==='uneven'?[12,20,29]:[24,24,24],block=n('block'),prefix=n('prefix'),r=allocation(lengths,block,prefix);
 $('static-slots').textContent=r.reserved+' 槽';$('paged-slots').textContent=r.allocated+' 槽';$('tail-slots').textContent=r.waste+' 槽';
 let next=r.shared+1;
 $('page-map').replaceChildren(...lengths.map((length,i)=>{
  const row=document.createElement('div');row.className='page-row';
  const label=document.createElement('strong');label.textContent=`请求 ${'ABC'[i]} · ${length} token`;row.append(label);
  for(let b=0;b<r.counts[i];b++){
   const cell=document.createElement('span'),used=Math.min(block,length-b*block),shared=b<r.shared;
   cell.className='page-block'+(shared?' shared':'');cell.textContent=(shared?'共享 S'+(b+1):'块 '+next++)+` · ${used}/${block}`;row.append(cell);
  }return row;
 }));
 $('page-result').textContent=`三个请求逻辑上共有 ${r.logical} 个 token。完整共享 ${r.shared} 个前缀块后，唯一 KV 有效载荷为 ${r.unique} 槽，实际分配 ${r.blocks} 块、共 ${r.allocated} 槽；其中尾块空余 ${r.waste} 槽。相同 S 编号指向同一份物理块。`;
 $('prefix-note').textContent=`指定公共前缀 ${prefix} token，只共享已填满的块：floor(${prefix}/${block}) = ${r.shared}。改变块大小，观察碎片与共享粒度如何相互影响。`;
}
let prefix=[],round=0;
function spec(reset=false){
 if(reset){prefix=[];round=0;}
 const k=n('draft-length'),r=speculate(prefix,k,n('draft-error'));
 $('draft-row').replaceChildren(...r.draft.map((t,i)=>{const s=document.createElement('span');s.className='token '+(i<r.accepted?'accepted':i===r.accepted?'rejected':'discarded');s.textContent=vocab[t];return s;}));
 $('spec-result').textContent=`接受连续前缀 ${r.accepted}/${k} 个草稿 token，${r.allAccepted?'全部通过后额外生成':'在首次不匹配处由目标补上'}「${vocab[r.correction]}」，本轮共输出 ${r.emitted.length} 个 token。后续草稿随错误前缀一起丢弃。`;
 const draftCost=n('draft-cost'),verifyCost=n('verify-cost'),cost=k*draftCost+verifyCost,speed=r.emitted.length/cost;
 $('spec-cost').textContent=`假设普通目标模型每 token 耗时 1 单位；草稿每 token ${draftCost} 单位，整轮并行校验 ${verifyCost} 单位。本轮成本 ${f(cost)}，普通逐个生成成本 ${r.emitted.length}；该假设下相对速度 ${f(speed)} 倍${speed<1?'，反而变慢':''}。`;
 $('spec-history').textContent=round?`已完成 ${round} 轮：${prefix.map(t=>vocab[t]).join(' ')}（输出与目标逐个贪心生成一致）`:'尚未执行；上方预览下一轮。';
 return r;
}
for(const id of ['weight-bits','batch','context','roof-heads'])$(id).addEventListener('input',roof);
for(const id of ['kv-context','kv-batch','kv-heads','kv-bits','kv-keep'])$(id).addEventListener('input',cache);
for(const id of ['workload','block','prefix'])$(id).addEventListener('change',pages);
for(const id of ['draft-length','draft-error','draft-cost','verify-cost'])$(id).addEventListener('change',()=>spec(true));
$('spec-step').addEventListener('click',()=>{if(round>=8){prefix=[];round=0;}const r=spec();for(const t of r.emitted){if(t!==nextToken(prefix))throw Error('Target mismatch');prefix.push(t);}round++;spec();});
$('spec-reset').addEventListener('click',()=>spec(true));
for(const field of document.querySelectorAll('input,select,button'))field.disabled=false;
roof();cache();pages();spec();
