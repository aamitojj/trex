'use strict';
function makeTomorrow({plan,clock=Date.now}){
 const day=()=>new Date(clock()+19800000).toISOString().slice(0,10);
 function evaluate(x,state){if(!x||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date))throw Error('Choose a planning date');const dt=Date.parse(x.date+'T00:00:00Z');if(!Number.isFinite(dt)||new Date(dt).toISOString().slice(0,10)!==x.date||x.date<day()||dt>Date.parse(day()+'T00:00:00Z')+90*86400000)throw Error('Choose today or a date within 90 days');
 if(!Array.isArray(x.candidates)||!x.candidates.length||x.candidates.length>20)throw Error('Enter 1–20 candidates');const notes=typeof x.notes==='string'?x.notes.slice(0,2000):'';const seen=new Set();const rows=x.candidates.map((v,i)=>{try{const input={...v,capital:state.capital/100,risk:state.dailyRisk/100};const p=plan(input);if(seen.has(p.symbol))throw Error('Duplicate symbol');seen.add(p.symbol);const remaining=Math.max(0,state.dailyRisk+Math.min(0,state.realized));const capital=Math.max(0,state.capital+Math.min(0,state.realized));const eligible=p.qty>0&&p.stopLoss<=remaining&&p.reserved<=capital&&!state.halted&&!state.position&&!state.exec?.pending;return {input,plan:p,eligible,rr:p.stopLoss?p.netTarget/p.stopLoss:0};}catch(e){return {error:'Row '+(i+1)+': '+e.message}}});
 return {date:x.date,createdAt:clock(),notes,rows:rows.sort((a,b)=>Number(!!b.eligible)-Number(!!a.eligible)||(b.rr||0)-(a.rr||0)),notice:'Independent alternative scenarios, not simultaneous trades. No market calendar or live quotes verified. Recalculate before simulated entry.'};
 }
 return {evaluate,day};
}
module.exports={makeTomorrow};
