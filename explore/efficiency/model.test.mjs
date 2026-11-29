import test from 'node:test';
import assert from 'node:assert/strict';
import {GiB,kvBytes,allocation,decodeBudget,speculate,nextToken} from './model.mjs';

test('32-layer 32-head FP16 KV uses 512 KiB per token; GQA and MQA have correct payloads',()=>{
 assert.equal(kvBytes({heads:32,tokens:1}),512*1024);
 assert.equal(kvBytes({heads:32,tokens:8192}),4*GiB);
 assert.equal(kvBytes({heads:8,tokens:8192}),GiB);
 assert.equal(kvBytes({heads:1,tokens:8192}),GiB/8);
 assert.equal(kvBytes({heads:8,tokens:8192,bits:4}),GiB/4);
});
test('cache accounting rounds retained tokens and scales concurrent requests',()=>{
 assert.equal(kvBytes({heads:1,tokens:3,keep:.5,batch:3}),2*32*128*2*3*2);
});
test('paging distinguishes tail slack and shared full blocks',()=>{
 assert.deepEqual(allocation([12,20,29],8,8),{shared:1,counts:[2,3,4],blocks:7,logical:61,unique:45,reserved:96,allocated:56,waste:11});
 assert.equal(allocation([12,20,29],16,8).shared,0);
 assert.equal(allocation([24,24,24],8).waste,0);
 assert.throws(()=>allocation([5],8,8));
});
test('weight-only precision leaves KV traffic unchanged; more contexts add traffic and work',()=>{
 const a=decodeBudget(),b=decodeBudget({weightBits:4}),c=decodeBudget({tokens:16384});
 assert.equal(a.kv,b.kv);assert.equal(a.weights/b.weights,4);
 assert.equal(c.kv/a.kv,2);assert.ok(c.flops>a.flops);
 assert.equal(a.stepMs,Math.max(a.computeMs,a.memoryMs));
});
test('first mismatch discards later drafts; all accepted drafts add a bonus token',()=>{
 assert.deepEqual(speculate([],4,3),{draft:[0,1,3,4],accepted:2,emitted:[0,1,2],correction:2,allAccepted:false});
 assert.equal(speculate([],4,1).emitted.length,1);
 assert.deepEqual(speculate([],4).emitted,[0,1,2,3,4]);
});
test('every emitted speculative sequence equals independent greedy decoding across rounds',()=>{
 for(const k of [2,4,6])for(const wrongAt of [0,1,3]){
  const actual=[],expected=[];
  for(let i=0;i<8;i++){
   const r=speculate(actual,k,wrongAt);actual.push(...r.emitted);
   for(let j=0;j<r.emitted.length;j++)expected.push(nextToken(expected));
   assert.deepEqual(actual,expected);
  }
 }
});
