import {mergeExperiment,schedule,workload,lowbitExperiment,rotate,symbols,weights} from './model.mjs';
const $=id=>document.getElementById(id),n=id=>Number($(id).value),f=(x,d=3)=>x.toFixed(d),complex=z=>`${f(z[0])} ${z[1]<0?'−':'+'} ${f(Math.abs(z[1]))}i`;
function merge(){
 const q0=n('merge-query'),q=n('future-query'),gap=n('key-gap'),r=mergeExperiment(q0,q,gap);
 for(const id of ['merge-query','future-query','key-gap'])$(id+'-value').textContent=f(n(id),1);
 $('full-output').textContent=f(r.full);$('naive-output').textContent=f(r.naive);$('corrected-output').textContent=f(r.corrected);
 $('merge-error').textContent=`相对完整 KV：直接平均的绝对误差 ${f(Math.abs(r.naive-r.full),6)}；固定补偿合并的绝对误差 ${f(Math.abs(r.corrected-r.full),6)}。`;
 $('merge-details').textContent=`合并时 q₀=${f(q0,1)}，合并值 v̄=${f(r.value)}，分数组偏置 c=${f(r.offset)}。当前 q=${f(q,1)}：完整两项的注意力质量 ${f(r.groupMass*100,1)}%，合并项 ${f(r.correctedMass*100,1)}%。`;
 $('merge-result').textContent=Math.abs(q-q0)<1e-9?'当前查询等于合并查询：补偿后输出在浮点误差内一致。现在移动“后续查询”，检查固定表示能否继续成立。':'后续查询已改变：合并时的保证不自动延续。把后续查询恢复为合并查询，可验证单步一致。';
 const h=150,y=v=>h-v*105;
 $('merge-chart').innerHTML=`<svg viewBox="0 0 600 260" role="img" aria-label="完整、平均合并、补偿合并的输出比较"><path d="M35 ${h}H565" stroke="#839e92"/><text x="35" y="25">输出范围 −1 到 1；横线为零</text>${[r.full,r.naive,r.corrected].map((v,i)=>`<rect x="${85+i*175}" y="${Math.min(h,y(v))}" width="80" height="${Math.max(2,Math.abs(y(v)-h))}" fill="${['#375db1','#b56939','#127260'][i]}"/><text x="${75+i*175}" y="240">${['完整 KV','直接平均','固定补偿'][i]}</text>`).join('')}</svg>`;
}
function timeline(r,jobs,label,maxTime){
 const left=85,w=490,row=33,colors=['#267260','#3b63af','#9a572f','#765aa0','#58773c','#9f445c'];
 return `<svg viewBox="0 0 600 295" role="img" aria-label="${label}六条请求的解码时间线"><text x="${left}" y="22">${label} · 每个色块生成 1 token</text>${jobs.map((j,id)=>`<text x="5" y="${58+id*row}">${'ABCDEF'[id]} · ${j.length}</text>${r.events.filter(e=>e.running.includes(id)).map(e=>`<rect x="${left+e.start/maxTime*w}" y="${40+id*row}" width="${w/maxTime*.9}" height="23" rx="2" fill="${colors[id]}"/>`).join('')}`).join('')}<text x="5" y="256">重组</text>${r.events.filter(e=>e.overhead).map(e=>`<rect x="${left+e.time/maxTime*w}" y="238" width="${e.overhead/maxTime*w}" height="23" fill="#74847e"/>`).join('')}<text x="${left}" y="285">0</text><text x="${left+w-65}" y="285">${f(maxTime,1)} 单位</text></svg>`;
}
function batching(){
 const jobs=workload($('job-pattern').value),cap=n('slots'),cost=n('insertion-cost'),a=schedule(jobs,cap,false),b=schedule(jobs,cap,true,cost),max=Math.max(a.time,b.time);
 $('static-time').textContent=f(a.time,1);$('dynamic-time').textContent=f(b.time,1);$('batch-ratio').textContent=f(a.time/b.time,2)+' 倍';
 $('static-timeline').innerHTML=timeline(a,jobs,'整批结束再补入',max);$('dynamic-timeline').innerHTML=timeline(b,jobs,'每轮补入空位',max);
 $('batch-details').textContent=`相同 ${a.tokens} 个输出 token：静态槽位利用率 ${f(a.utilization*100,1)}%，动态 ${f(b.utilization*100,1)}%；平均完成延迟分别 ${f(a.meanLatency,2)} 与 ${f(b.meanLatency,2)} 单位。延迟从每条请求到达开始计数。`;
 $('batch-result').textContent=a.time>b.time?'这次动态补入更早完成了全部请求；检查时间线里少掉的空位。':a.time===b.time?'这次两种方式同时完成：请求长度接近时，可能没有足够空位可补。':'这次重组开销超过了补空位的收益。动态调度也需要适合的实现与负载。';
}
function lowbit(){
 const z=[n('input-real'),n('input-imag')],scale=n('quant-scale'),stages=n('quant-stages'),r=lowbitExperiment(z,scale,stages),code=n('unit-code'),rotated=rotate(z,code);
 $('input-real-value').textContent=f(z[0],1);$('input-imag-value').textContent=f(z[1],1);
 $('rotation-result').textContent=`${symbols[code]} × (${complex(z)}) = ${complex(rotated)}；符号翻转或实虚部交换即可得到。共享缩放仍需另外处理。`;
 $('quant-original').textContent=complex(r.original);$('quant-output').textContent=complex(r.result);$('quant-error').textContent=f(r.error,6);
 $('quant-budget').textContent=`4 个复权重：码字 ${r.payloadBits} bit + 共享缩放 ${r.scaleBits} bit = ${r.payloadBits+r.scaleBits} bit；复 FP16 对照为 ${r.baselineBits} bit。${stages} 个残差阶段，每阶段每复权重用 2 bit，另存一个假设为 FP16 的共享尺度。`;
 $('quant-table').innerHTML=r.quantized.map((q,i)=>`<tr><td>w${i+1} = ${complex(weights[i])}</td><td>${q.terms.map(t=>f(t.gain,2)+'·'+symbols[t.code]).join(' + ')}</td><td>${complex(q.approx)}</td><td>${f(q.error)}</td></tr>`).join('');
 const p=(x,y)=>[280+x*100,150-y*100],axes='<path d="M120 150H440M280 15V285" stroke="#97aba2"/>',dots=r.quantized.map((q,i)=>{
  const [x,y]=p(...weights[i]),[a,b]=p(...q.approx);return `<path d="M${x} ${y}L${a} ${b}" stroke="#879a92" stroke-dasharray="4 3"/><circle cx="${x}" cy="${y}" r="6" fill="#375db1"/><rect x="${a-5}" y="${b-5}" width="10" height="10" fill="#b56939"/><text x="${x+8}" y="${y-8}">w${i+1}</text>`;
 }).join('');
 $('complex-chart').innerHTML=`<svg viewBox="0 0 600 310" role="img" aria-label="蓝色圆点为原始复权重，橙色方块为量化重建，虚线连接误差">${axes}<text x="25" y="25">蓝圆：原权重</text><text x="25" y="50">橙方：量化重建</text><text x="445" y="145">实部</text><text x="290" y="25">虚部</text>${dots}</svg>`;
}
for(const id of ['merge-query','future-query','key-gap'])$(id).addEventListener('input',merge);
$('match-query').addEventListener('click',()=>{$('future-query').value=$('merge-query').value;merge();});
for(const id of ['job-pattern','slots','insertion-cost'])$(id).addEventListener('change',batching);
for(const id of ['input-real','input-imag','unit-code','quant-scale','quant-stages'])$(id).addEventListener('input',lowbit);
for(const e of document.querySelectorAll('input,select,button'))e.disabled=false;
merge();batching();lowbit();
