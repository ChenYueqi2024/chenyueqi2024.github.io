function softmax(logits){const m=Math.max(...logits),e=logits.map(x=>Math.exp(x-m)),s=e.reduce((a,b)=>a+b,0);return e.map(x=>x/s);}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export function mergeExperiment(q0=1,q=1,gap=1){
 const keys=[-gap,gap,.5],values=[-1,1,.2],original=softmax(keys.map(k=>q*k));
 const atMerge=softmax([q0*keys[0],q0*keys[1]]),value=dot(atMerge,values.slice(0,2));
 const m=Math.max(q0*keys[0],q0*keys[1]),offset=m+Math.log(Math.exp(q0*keys[0]-m)+Math.exp(q0*keys[1]-m));
 const corrected=softmax([offset,q*.5]),naive=softmax([0,q*.5]);
 return {full:dot(original,values),naive:dot(naive,[0,.2]),corrected:dot(corrected,[value,.2]),groupMass:original[0]+original[1],correctedMass:corrected[0],value,offset};
}

export function schedule(jobs,capacity=2,dynamic=false,insertionCost=0){
 const pending=jobs.map((j,i)=>({...j,id:i,left:j.length})),done=[],events=[];let active=[],time=0,round=0;
 while(done.length<jobs.length){
  if(round++>1000)throw Error('Invalid schedule');
  if(dynamic)active=active.filter(j=>j.left>0);else if(active.every(j=>j.left===0))active=[];
  const continuing=active.some(j=>j.left>0),added=[];
  while(active.length<capacity){const i=pending.findIndex(j=>j.arrival<=time);if(i<0)break;const [job]=pending.splice(i,1);active.push(job);added.push(job.id);}
  if(!active.some(j=>j.left>0)){time=Math.min(...pending.map(j=>j.arrival));continue;}
  const overhead=dynamic&&continuing&&added.length?insertionCost:0,start=time+overhead,end=start+1;
  const running=active.filter(j=>j.left>0).map(j=>j.id);
  events.push({time,start,end,overhead,running:[...running],added});
  for(const j of active)if(j.left>0){j.left--;if(!j.left)done.push({id:j.id,end,latency:end-j.arrival});}
  time=end;
 }
 const tokens=jobs.reduce((s,j)=>s+j.length,0);
 return {events,done,time,tokens,utilization:tokens/(time*capacity),meanLatency:done.reduce((s,j)=>s+j.latency,0)/done.length};
}
export function workload(type){return [2,8,1,3,2,5].map((length,i)=>({length:type==='balanced'?4:length,arrival:type==='staggered'?Math.floor(i/2)*3:0}));}

export const weights=[[.8,.2],[-.3,.7],[-.9,-.4],[.2,-.8]];
export function rotate([a,b],code){return [[a,b],[-a,-b],[-b,a],[b,-a]][code];}
export const symbols=['+1','−1','+i','−i'];
export function quantize(w,scale=1,stages=1){
 let approx=[0,0],residual=[...w];const terms=[];
 for(let s=0;s<stages;s++){
  const gain=scale/2**s,code=Math.abs(residual[0])>=Math.abs(residual[1])?(residual[0]>=0?0:1):(residual[1]>=0?2:3);
  const unit=[[1,0],[-1,0],[0,1],[0,-1]][code];approx=approx.map((x,i)=>x+gain*unit[i]);residual=w.map((x,i)=>x-approx[i]);terms.push({code,gain,point:[...approx]});
 }
 return {approx,residual,terms,error:Math.hypot(...residual)};
}
export const complexMultiply=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
export function lowbitExperiment(input=[.6,.8],scale=1,stages=1){
 const quantized=weights.map(w=>quantize(w,scale,stages));
 const sum=arr=>arr.reduce((s,v)=>s.map((x,i)=>x+v[i]),[0,0]);
 const original=sum(weights.map(w=>complexMultiply(w,input))),result=sum(quantized.map(w=>complexMultiply(w.approx,input)));
 return {quantized,original,result,error:Math.hypot(...original.map((x,i)=>x-result[i])),payloadBits:weights.length*2*stages,scaleBits:16*stages,baselineBits:weights.length*32};
}
