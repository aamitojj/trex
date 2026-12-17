'use strict';
(function(root){
function backtest(rows,o){
 if(!Array.isArray(rows)||!o||rows.length>20000||!Number.isInteger(o.fast)||!Number.isInteger(o.slow)||o.fast<2||o.slow<=o.fast||o.slow>200||rows.length<=o.slow||![o.capital,o.stop,o.target,o.cost,o.slip].every(Number.isFinite)||o.capital<1||o.capital>1e7||o.stop<=0||o.stop>20||o.target<=0||o.target>50||o.cost<0||o.cost>100||o.slip<0||o.slip>5)throw Error('Invalid parameters or insufficient history');
 let a=0,b=0,prior=null,signal=false,p=null,cash=o.capital,peak=cash,drawdown=0,trades=[],equity=[];
 const exit=(price,t,why)=>{const sell=price*(1-o.slip/100),net=(sell-p.price-o.cost)*p.qty;cash+=net;trades.push({entry:p.t,exit:t,buy:p.price,sell,qty:p.qty,net,why});p=null};
 for(let i=0;i<rows.length;i++){const x=rows[i];if(![x.o,x.h,x.l,x.c].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(x.t)||(i&&x.t<=rows[i-1].t)||x.h<Math.max(x.o,x.c,x.l)||x.l>Math.min(x.o,x.c,x.h))throw Error('Invalid candles');
 if(signal&&!p){const price=x.o*(1+o.slip/100),qty=Math.min(1e6,Math.floor(cash/(price+o.cost)));if(qty>0)p={price,qty,t:x.t,stop:price*(1-o.stop/100),target:price*(1+o.target/100)}}signal=false;
 if(p){if(x.o<=p.stop)exit(x.o,x.t,'Gap stop');else if(x.o>=p.target)exit(p.target,x.t,'Target at open');else if(x.l<=p.stop)exit(p.stop,x.t,'Stop first');else if(x.h>=p.target)exit(p.target,x.t,'Target')}
 a+=x.c;b+=x.c;if(i>=o.fast)a-=rows[i-o.fast].c;if(i>=o.slow)b-=rows[i-o.slow].c;if(i>=o.slow-1){const diff=a/o.fast-b/o.slow;if(prior!==null&&prior<=0&&diff>0&&!p)signal=true;prior=diff}
 if(i===rows.length-1&&p)exit(x.c,x.t,'End of history');const mark=cash+(p?(x.c*(1-o.slip/100)-p.price-o.cost)*p.qty:0);peak=Math.max(peak,mark);drawdown=Math.max(drawdown,(peak-mark)/peak*100);equity.push(mark)}
 return {trades,equity,net:cash-o.capital,ending:cash,drawdown,winRate:trades.length?trades.filter(x=>x.net>0).length/trades.length*100:0};
}
function study(rows){if(!Array.isArray(rows)||rows.length<2)throw Error('Need historical candles');const p=rows.at(-1),prev=rows.at(-2),r=rows.slice(-20);return {count:rows.length,close:p.c,change:(p.c-prev.c)/prev.c*100,high:Math.max(...r.map(x=>x.h)),low:Math.min(...r.map(x=>x.l)),volume:r.reduce((s,x)=>s+x.v,0)/r.length}}
function journal(rows){const r=rows.filter(x=>Number.isSafeInteger(x.net));let net=0,peak=0,dd=0,wins=0,loss=0;for(const x of r.slice().reverse()){net+=x.net;peak=Math.max(peak,net);dd=Math.max(dd,peak-net);if(x.net>0)wins++;else if(x.net<0)loss++}return {count:r.length,net,dd,wins,loss,winRate:r.length?wins/r.length*100:0}}
const api={backtest,study,journal};if(typeof module==='object'&&module.exports)module.exports=api;else root.TrexLearn=Object.freeze(api)})(globalThis);
