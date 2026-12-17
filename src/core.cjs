'use strict';
function plan(input) {
  if(!input||typeof input!=='object') throw Error('Enter trade details.');
  const money=(v,name,min=1,max=10000000000)=>{if(typeof v!=='number'||!Number.isFinite(v)||v*100<min||v*100>max||Math.abs(v*100-Math.round(v*100))>1e-5)throw Error('Invalid '+name);return Math.round(v*100)};
  const symbol=String(input.symbol||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9&.-]{0,29}$/.test(symbol))throw Error('Invalid symbol');
  const side=input.side;if(!['BUY','SELL'].includes(side))throw Error('Invalid direction');
  const entry=money(input.entry,'entry'),stop=money(input.stop,'stop'),target=money(input.target,'target'),tick=money(input.tick,'tick'),capital=money(input.capital,'capital'),risk=money(input.risk,'risk'),goal=money(input.goal,'goal'),cost=money(input.cost,'estimated round-trip cost/share',0);
  const dir=side==='BUY'?1:-1;const reward=dir*(target-entry),loss=dir*(entry-stop);
  if(reward<=0||loss<=0)throw Error('Stop and target must be on opposite sides of entry.');
  if([entry,stop,target].some(v=>v%tick))throw Error('Prices must match instrument tick size.');
  if(reward<=cost)throw Error('Estimated costs consume the target movement.');
  const desired=Math.ceil(goal/(reward-cost)),capQty=Math.floor(capital/(entry+cost)),riskQty=Math.floor(risk/(loss+cost)),qty=Math.min(desired,capQty,riskQty,1000000);
  const reason=qty===desired?'Target attainable in this scenario':qty===riskQty?'Risk budget limits size':qty===capQty?'Capital limits size':'Quantity ceiling limits size';
  return {symbol,side,entry,stop,target,tick,capital,risk,goal,cost,qty,desired,capQty,riskQty,netTarget:qty*(reward-cost),stopLoss:qty*(loss+cost),reserved:qty*(entry+cost),meetsGoal:qty===desired,reason};
}
function transition(state,action,now=Date.now()){
  if(!state||state.version!==1||!action||typeof action.type!=='string')throw Error('Invalid session');
  const s={...state,position:state.position?{...state.position}:null,journal:state.journal.slice(),watch:state.watch.slice(),log:state.log.slice()};const log=(message)=>{s.log.unshift({at:now,message});s.log=s.log.slice(0,100)};
  const exit=(price,why)=>{const p=s.position;const net=(p.side==='BUY'?1:-1)*(price-p.entry)*p.qty-p.cost*p.qty;s.realized+=net;s.journal.unshift({symbol:p.symbol,side:p.side,qty:p.qty,entry:p.entry,exit:price,net,why,at:now});s.position=null;log('Paper position closed: '+why);if(s.realized<=-s.dailyRisk)s.halted=true};
  if(action.type==='kill'){s.halted=true;log('New entries halted; exits remain available.');}
  else if(action.type==='configure'){if(s.position||s.journal.length||s.halted)throw Error('Session already started.');const p=plan(action.input);s.dailyRisk=p.risk;s.capital=p.capital;log('Session limits configured.');}
  else if(action.type==='open'){
    if(s.halted||s.position)throw Error('Session halted or a position already exists.');
    const p=plan(action.input);if(!p.qty)throw Error('No feasible quantity.');
    if(p.capital!==s.capital||p.risk!==s.dailyRisk)throw Error('Plan must use configured session limits.');
    if(p.reserved>s.capital+Math.min(0,s.realized)||p.stopLoss>s.dailyRisk+Math.min(0,s.realized))throw Error('Remaining session capital or risk is insufficient.');
    s.position={...p,last:p.entry,opened:now};log('Simulated entry at user-supplied price; no broker order.');
  } else if(action.type==='tick'||action.type==='close'){
    const p=s.position;if(!p)throw Error('No open paper position.');
    const v=action.price;if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>100000000||Math.abs(v*100-Math.round(v*100))>1e-5)throw Error('Invalid simulated price.');
    const price=Math.round(v*100);if(price%p.tick)throw Error('Price is not on tick grid.');
    p.last=price;const dir=p.side==='BUY'?1:-1;const mark=dir*(price-p.entry)*p.qty-p.cost*p.qty;
    if(action.type==='close')exit(price,'Manual exit');else if(dir*(price-p.stop)<=0)exit(price,'Stop crossed');else if(dir*(price-p.target)>=0)exit(price,'Target crossed');else if(s.realized+mark<=-s.dailyRisk){s.halted=true;exit(price,'Session risk threshold');}
  } else if(action.type==='watch'){const symbol=String(action.symbol||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9&.-]{0,29}$/.test(symbol))throw Error('Invalid symbol');if(!s.watch.includes(symbol)&&s.watch.length<100)s.watch.push(symbol);}
  else throw Error('Unsupported action');
  return s;
}
function initial(){return {version:1,capital:10000000,dailyRisk:50000,realized:0,halted:false,position:null,watch:[],journal:[],log:[]}}
module.exports={plan,transition,initial};
