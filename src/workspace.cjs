'use strict';
const fields=['watch','draft','preferences','research','learning','archives'];
const fail=()=>{throw Error('Invalid workspace data')};
function txt(x,n){if(typeof x!=='string'||x.length>n)fail();return x}
function num(x){if(typeof x!=='number'||!Number.isFinite(x))fail();return x}
function sym(x){if(typeof x!=='string'||!/^[A-Z0-9][A-Z0-9&.-]{0,29}$/.test(x))fail();return x}
function arr(x,n){if(!Array.isArray(x)||x.length>n)fail();return x}
function draft(x){if(x===null)return null;if(!x||!/^\d{4}-\d{2}-\d{2}$/.test(x.date))fail();return {date:x.date,notes:txt(x.notes||'',2000),candidates:arr(x.candidates,20).map(c=>({symbol:sym(c.symbol),side:['BUY','SELL'].includes(c.side)?c.side:fail(),entry:num(c.entry),stop:num(c.stop),target:num(c.target),tick:num(c.tick),goal:num(c.goal),cost:num(c.cost)}))}}
function validateWorkspace(x){if(!x||x.v!==1)fail();const watch=[...new Set(arr(x.watch,100).map(sym))].sort();const p=x.preferences||{};
 const preferences={models:arr(p.models||[],3).map(m=>({id:['ollama','groq','openai'].includes(m.id)?m.id:fail(),model:txt(m.model,160)})),capital:p.capital==null?null:num(p.capital),risk:p.risk==null?null:num(p.risk)};
 const research=arr(x.research||[],12).map(r=>({role:['user','assistant'].includes(r.role)?r.role:fail(),content:txt(r.content,12000)}));
 const learning=arr(x.learning||[],20).map(r=>({at:num(r.at),summary:txt(r.summary,4000)}));
 const archives=arr(x.archives||[],20).map(a=>({device:txt(a.device,80),at:num(a.at),journal:arr(a.journal,200).map(j=>({symbol:sym(j.symbol),side:['BUY','SELL'].includes(j.side)?j.side:fail(),qty:num(j.qty),entry:num(j.entry),exit:num(j.exit),net:num(j.net),why:txt(j.why,80),at:num(j.at)}))}));
 const data={v:1,watch,draft:draft(x.draft??null),preferences,research,learning,archives};if(Buffer.byteLength(JSON.stringify(data))>850000)fail();return data;
}
function emptyWorkspace(){return validateWorkspace({v:1,watch:[],draft:null})}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Per-field three-way merge. Watchlists are additive (there is currently no removal UI).
function mergeWorkspace(base,local,remote){const b=validateWorkspace(base),l=validateWorkspace(local),r=validateWorkspace(remote),data={v:1},conflicts=[];
 for(const k of fields){if(same(l[k],b[k]))data[k]=r[k];else if(same(r[k],b[k])||same(l[k],r[k]))data[k]=l[k];else if(k==='watch')data[k]=[...new Set([...l[k],...r[k]])].sort();else if(k==='archives'){const m=new Map(r[k].map(x=>[x.device,x]));for(const a of l[k])if(!m.has(a.device)||m.get(a.device).at<a.at)m.set(a.device,a);data[k]=[...m.values()].sort((a,b)=>b.at-a.at).slice(0,20)}else{data[k]=l[k];conflicts.push(k)}}
 return {data:validateWorkspace(data),conflicts};
}
module.exports={validateWorkspace,emptyWorkspace,mergeWorkspace,fields,same};
