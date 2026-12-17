'use strict';
function createExecution({plan,transition,clock=Date.now,measure=()=>0}){
 const idok=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,80}$/.test(id);
 const checkPrice=(v,tick)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>1e8||Math.abs(v*100-Math.round(v*100))>1e-5||Math.round(v*100)%tick)throw Error('Invalid simulated quote or tick size');return Math.round(v*100)};
 function hydrate(state){
  if(state.exec===undefined)return {...state,exec:{version:1,orders:[],pending:null,active:null,latencies:[],legacy:!!state.position}};
  const e=state.exec;
  if(!e||e.version!==1||!Array.isArray(e.orders)||e.orders.length>10000||!Array.isArray(e.latencies)||e.latencies.length>256||typeof e.legacy!=='boolean')throw Error('Invalid execution ledger');
  const ids=new Set();for(const o of e.orders){if(!idok(o.id)||ids.has(o.id)||!['PENDING','FILLED','CANCELLED','CLOSED','REJECTED'].includes(o.status))throw Error('Invalid order ledger');ids.add(o.id);}
  if(e.pending!==null&&(!ids.has(e.pending.id)||e.orders.find(o=>o.id===e.pending.id).status!=='PENDING'||state.position||state.halted))throw Error('Unreconciled pending order');
  if(e.active!==null&&(!state.position||!ids.has(e.active)||e.orders.find(o=>o.id===e.active).status!=='FILLED'))throw Error('Unreconciled position');
  if(state.position&&!e.active&&!e.legacy)throw Error('Untracked position');
  if(e.orders.filter(o=>o.status==='PENDING').length!==(e.pending?1:0)||e.orders.filter(o=>o.status==='FILLED').length!==(e.active?1:0))throw Error('Unreconciled order status');
  return state;
 }
 function apply(old,action){
  if(!action||typeof action.type!=='string')throw Error('Invalid action');
  const t=clock(),start=measure();let s=hydrate(old),e={...s.exec,orders:s.exec.orders.slice(),latencies:s.exec.latencies.slice()},out;
  const patch=(id,fields)=>{const i=e.orders.findIndex(o=>o.id===id);if(i<0)throw Error('Order not found');e.orders[i]={...e.orders[i],...fields}};
  const validate=input=>{if(s.halted||s.position||e.pending)throw Error('Halted, position open or entry pending');const p=plan(input);if(!p.qty||p.capital!==s.capital||p.risk!==s.dailyRisk||p.reserved>s.capital+Math.min(0,s.realized)||p.stopLoss>s.dailyRisk+Math.min(0,s.realized))throw Error('Plan exceeds remaining capital or risk');return p};
  const finish=(next)=>{if(s.position&&!next.position){if(e.active){const j=next.journal[0];patch(e.active,{status:'CLOSED',closed:t,exit:j.exit,net:j.net,reason:j.why});e.active=null;}e.legacy=false;}return next};
  if(action.type==='open'||action.type==='queue'){
   if(!idok(action.id))throw Error('Missing entry request ID');
   const existing=e.orders.find(o=>o.id===action.id);
   if(existing)return s;
   if(e.orders.length>=10000)throw Error('Execution ledger full; no new entries');
   const p=validate(action.input);
   const ticket={id:action.id,symbol:p.symbol,side:p.side,qty:p.qty,entry:p.entry,stop:p.stop,target:p.target,created:t,kind:action.type==='queue'?'LIMIT':'SIMULATED',status:action.type==='queue'?'PENDING':'FILLED'};
   e.orders.push(ticket);
   if(action.type==='queue'){e.pending={id:ticket.id,input:{...action.input},tick:p.tick,entry:p.entry,side:p.side};out=s;}
   else{out=transition(s,{type:'open',input:action.input},t);e.active=ticket.id;patch(ticket.id,{filled:t});}
  }else if(action.type==='pendingQuote'){
   if(!e.pending)throw Error('No pending entry');const p=e.pending,price=checkPrice(action.price,p.tick);
   if((p.side==='BUY'&&price<=p.entry)||(p.side==='SELL'&&price>=p.entry)){
    e.pending=null;
    try{validate(p.input);out=transition(s,{type:'open',input:p.input},t);e.active=p.id;patch(p.id,{status:'FILLED',filled:t,triggerPrice:price});}
    catch{patch(p.id,{status:'REJECTED',closed:t,reason:'Capital or risk validation failed'});out=s;}
   }else out=s;
  }else if(action.type==='cancelPending'||action.type==='kill'){
   if(e.pending){patch(e.pending.id,{status:'CANCELLED',closed:t,reason:action.type==='kill'?'Kill switch':'User cancelled'});e.pending=null;}else if(action.type==='cancelPending')throw Error('No pending entry');
   out=action.type==='kill'?transition(s,action,t):s;
  }else if(action.type==='configure'){if(e.pending)throw Error('Cancel pending entry first');out=transition(s,action,t);}
  else if(['tick','close','watch'].includes(action.type))out=finish(transition(s,action,t));
  else throw Error('Unsupported execution action');
  if(action.type!=='watch'){const ms=measure()-start;if(Number.isFinite(ms)&&ms>=0)e.latencies.push(ms);if(e.latencies.length>256)e.latencies.shift();}
  return hydrate({...out,exec:e});
 }
 function metrics(state){const l=hydrate(state).exec.latencies.slice().sort((a,b)=>a-b),q=p=>l.length?l[Math.ceil(p*l.length)-1]:null;return {samples:l.length,p50:q(.5),p95:q(.95),p99:q(.99)}}
 return {hydrate,apply,metrics};
}
module.exports={createExecution};
