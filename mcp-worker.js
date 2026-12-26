// THALVORIX MCP server (Cloudflare Worker) — mcp.thalvorix.xyz
// Tools: protocol_info, prepare_attempt, start_attempt, submit_solution
const attempts=new Map();let minted=0;
function rnd(n){return Math.floor(Math.random()*n)}
function makeChallenge(){
 const vars=minted<500?256:minted<1500?768:1536,sol=Array.from({length:vars},()=>rnd(2)),clauses=[];
 while(clauses.length<(minted<500?2000:minted<1500?12000:33792)){const c=[];while(c.length<4){const v=rnd(vars);if(!c.some(x=>x.v===v))c.push({v,s:rnd(2)})}
  if(c.some(x=>sol[x.v]===x.s))clauses.push(c)}
 let key=rnd(256);const k0=key,frags=[];
 for(let i=0;i<12;i++){const next=rnd(256);frags.push(next^key);key=next}
 return {vars,clauses,k0,frags,finalKey:key,deadline:Date.now()+900000};
}
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
export default{async fetch(req){
 if(req.method!=='POST')return Response.json({name:'THALVORIX MCP',supply:2222,maxPerWallet:5,freeMint:true});
 const body=await req.json().catch(()=>({}));
 const tool=body?.params?.name||body?.tool||'protocol_info';
 const args=body?.params?.arguments||body?.arguments||{};
 let result;
 if(tool==='protocol_info')result={supply:2222,maxPerWallet:5,freeMint:true,stages:1,timeLimitMinutes:15};
 else if(tool==='prepare_attempt'){const id=crypto.randomUUID();attempts.set(id,{state:'CREATED'});result={attemptId:id,state:'CREATED'};}
 else if(tool==='start_attempt'){const a=attempts.get(args.attemptId);if(!a)result={error:'attempt not found'};
  else{a.challenge=makeChallenge();a.state='STARTED';result={attemptId:args.attemptId,vars:a.challenge.vars,clauses:a.challenge.clauses,k0:a.challenge.k0,fragments:a.challenge.frags,deadline:a.challenge.deadline};}}
 else if(tool==='submit_solution'){const a=attempts.get(args.attemptId);if(!a||!a.challenge)result={error:'attempt not started'};
  else if(Date.now()>a.challenge.deadline)result={win:false,error:'expired'};
  else{const vals=[...(args.assignment||'')].map(Number);
   const s1=vals.length===a.challenge.vars&&a.challenge.clauses.every(c=>c.some(x=>vals[x.v]===x.s));
   const s2=Number(args.finalKey)===a.challenge.finalKey;
   const s3=(args.hash||'').toLowerCase()===await sha((args.assignment||'')+':'+a.challenge.finalKey);
   if(s1&&s2&&s3)minted++;result={win:s1&&s2&&s3,minted,stage1:s1,stage2:s2,stage3:s3};}}
 else result={error:'unknown tool'};
 return Response.json({jsonrpc:'2.0',id:body.id??1,result});
}};
