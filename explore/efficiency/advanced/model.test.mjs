import test from 'node:test';import assert from 'node:assert/strict';
import {mergeExperiment,schedule,workload,rotate,complexMultiply,lowbitExperiment} from './model.mjs';
test('query-specific merging preserves current output, not arbitrary future queries',()=>{
 for(const q of [-2,-.3,0,1,2])for(const d of [0,.4,2]){const r=mergeExperiment(q,q,d);assert.ok(Math.abs(r.corrected-r.full)<1e-12);}
 assert.ok(Math.abs(mergeExperiment(1,-1,1).corrected-mergeExperiment(1,-1,1).full)>.2);
 assert.ok(Math.abs(mergeExperiment(0,0,1).naive-mergeExperiment(0,0,1).full)>.01);
});
test('scheduler hand calculation: dynamic fills holes, overhead can reverse benefit',()=>{
 const jobs=workload('mixed');assert.equal(schedule(jobs,2,false).time,16);assert.equal(schedule(jobs,2,true).time,13);
 assert.ok(schedule(jobs,2,true,3).time>16);
 assert.equal(schedule(workload('balanced'),2,false).time,schedule(workload('balanced'),2,true).time);
});
test('all requests complete once and preserve arrival and token counts',()=>{
 for(const type of ['mixed','balanced','staggered'])for(const cap of [2,3])for(const mode of [false,true]){
  const jobs=workload(type),r=schedule(jobs,cap,mode,.5);assert.equal(new Set(r.done.map(x=>x.id)).size,jobs.length);
  for(let i=0;i<jobs.length;i++)assert.equal(r.events.filter(e=>e.running.includes(i)).length,jobs[i].length);
  for(const e of r.events){assert.ok(e.running.length<=cap);for(const id of e.running)assert.ok(e.start>=jobs[id].arrival);}
  assert.ok(r.utilization>0&&r.utilization<=1);
 }
});
test('four codewords are exact sign flips and swaps',()=>{
 const z=[.6,-.8];for(const [i,w] of [[1,0],[-1,0],[0,1],[0,-1]].entries())assert.deepEqual(rotate(z,i),complexMultiply(w,z));
});
test('explicit low-bit payload includes per-stage scale overhead',()=>{
 const r=lowbitExperiment([.6,.8],1,2);assert.equal(r.payloadBits,16);assert.equal(r.scaleBits,32);assert.equal(r.baselineBits,128);
 assert.ok(Math.abs(r.original[0]-.12)<1e-12);assert.ok(Math.abs(r.original[1]+.34)<1e-12);
 assert.ok(Number.isFinite(r.error));
 for(const q of r.quantized)assert.equal(q.terms.length,2);
});
