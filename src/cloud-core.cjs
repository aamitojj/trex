'use strict';
function createCloudEngine({execution,initial,plan,load,save,clock=Date.now,hash,serverId,role='primary'}){
 const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{16,80}$/.test(v);
 const err=(message,status=400)=>Object.assign(Error(message),{status});
 if(!validId(serverId)||!['primary','standby'].includes(role))throw Error('Invalid server identity or role');
 let db=load();if(db===null){db={version:1,serverId,revision:0,state:execution.hydrate(initial()),receipts:{}};save(db)}
 if(db.version!==1||db.serverId!==serverId||!Number.isSafeInteger(db.revision)||db.revision<0||!db.receipts||Array.isArray(db.receipts)||Object.keys(db.receipts).length!==db.revision||db.revision>10000)throw Error('Invalid or mismatched CloudLink ledger');
 execution.hydrate(db.state);
 let faulted=false;
 function snapshot(){const s=db.state;return {serverId,role,mode:'REMOTE PAPER ONLY',revision:db.revision,faulted,serverTime:clock(),state:{capital:s.capital,dailyRisk:s.dailyRisk,realized:s.realized,halted:s.halted,position:s.position,pending:s.exec.pending,orders:s.exec.orders.slice(-20).reverse(),journal:s.journal.slice(0,20)}}}
 function command(x){
  if(role!=='primary')throw err('Standby is read-only; no automatic promotion',403);
  if(faulted)throw err('Persistence fault; restart and reconcile before any command',503);
  if(!x||!validId(x.id)||x.serverId!==serverId||!Number.isSafeInteger(x.revision)||!Number.isSafeInteger(x.expiresAt)||!x.action||!['open','queue','pendingQuote','tick','close','cancelPending','kill','configure'].includes(x.action.type))throw err('Invalid remote command');
  const digest=hash(JSON.stringify({revision:x.revision,expiresAt:x.expiresAt,action:x.action}));
  if(Object.hasOwn(db.receipts,x.id)){if(db.receipts[x.id].digest!==digest)throw err('Request ID already used for a different command',409);return {receipt:db.receipts[x.id],snapshot:snapshot(),duplicate:true}}
  if(x.expiresAt<clock()||x.expiresAt>clock()+30000)throw err('Command expired or clock mismatch; refresh and review',409);
  if(x.revision!==db.revision)throw err('Server state changed; refresh and review',409);
  if(db.revision>=10000)throw err('Ledger full; export and create a new session after reconciliation',503);
  const action={...x.action,id:x.id};const next=execution.apply(db.state,action);
  const receipt={id:x.id,digest,revision:db.revision+1,at:clock(),type:action.type};
  const candidate={...db,revision:db.revision+1,state:next,receipts:{...db.receipts,[x.id]:receipt}};
  try{save(candidate)}catch{faulted=true;throw err('Persistence failed; no further commands allowed',503)}
  db=candidate;return {receipt,snapshot:snapshot(),duplicate:false}
 }
 return {snapshot,command,preview:input=>plan(input),receipt:id=>{if(!validId(id))throw err('Invalid receipt ID');return Object.hasOwn(db.receipts,id)?db.receipts[id]:null}};
}
module.exports={createCloudEngine};
