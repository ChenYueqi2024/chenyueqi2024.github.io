export const GiB=2**30;
export function kvBytes({layers=32,heads=8,dim=128,tokens=8192,batch=1,bits=16,keep=1}={}){
  return 2*layers*heads*dim*Math.ceil(tokens*keep)*batch*bits/8;
}
export function decodeBudget({params=7e9,weightBits=16,batch=1,tokens=8192,heads=8,compute=100,bandwidth=1000}={}){
  const weights=params*weightBits/8,kv=kvBytes({heads,tokens,batch});
  const flops=2*params*batch+4*32*batch*tokens*32*128;
  const computeMs=flops/(compute*1e12)*1000,memoryMs=(weights+kv)/(bandwidth*1e9)*1000;
  return {weights,kv,flops,computeMs,memoryMs,stepMs:Math.max(computeMs,memoryMs),tokensPerSecond:batch/Math.max(computeMs,memoryMs)*1000};
}
export function allocation(lengths,block,prefix=0,reserve=32){
  if(!lengths.length||block<1||prefix<0||prefix>Math.min(...lengths)||lengths.some(n=>n>reserve||n<0))throw Error('Invalid allocation');
  const shared=Math.floor(prefix/block),counts=lengths.map(n=>Math.ceil(n/block));
  const blocks=counts.reduce((a,b)=>a+b,0)-(lengths.length-1)*shared;
  const logical=lengths.reduce((a,b)=>a+b,0),unique=logical-(lengths.length-1)*shared*block;
  return {shared,counts,blocks,logical,unique,reserved:lengths.length*reserve,allocated:blocks*block,waste:blocks*block-unique};
}
// Deterministic autoregressive target: each next token depends on the verified last token.
export const vocab=['看','见','光','的','形','状','。'];
export function nextToken(prefix){return prefix.length?(prefix.at(-1)+1)%vocab.length:0;}
export function speculate(prefix,k,wrongAt=0){
  const draft=[],context=[...prefix];
  for(let i=0;i<k;i++){const token=(nextToken(context)+(i+1===wrongAt?1:0))%vocab.length;draft.push(token);context.push(token);}
  let accepted=0;
  while(accepted<k&&draft[accepted]===nextToken([...prefix,...draft.slice(0,accepted)]))accepted++;
  const acceptedTokens=draft.slice(0,accepted);
  const correction=nextToken([...prefix,...acceptedTokens]);
  return {draft,accepted,emitted:[...acceptedTokens,correction],correction,allAccepted:accepted===k};
}
