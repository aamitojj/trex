'use strict';
(function(root){
function normalize(rows){
  if(!Array.isArray(rows)||rows.length<2||rows.length>20000)throw Error('Import 2–20,000 candles.');
  const numeric=(value,name)=>{if((typeof value!=='number'&&typeof value!=='string')||String(value).trim()===''||!Number.isFinite(Number(value)))throw Error('Invalid '+name);return Number(value)};
  const time=(v)=>{if(typeof v!=='string'||!(/^\d{4}-\d{2}-\d{2}$/.test(v)||/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(v)))throw Error('Use ISO date or timestamp with timezone');const date=v.slice(0,10), day=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date)throw Error('Invalid calendar date');const t=Date.parse(v);if(!Number.isFinite(t))throw Error('Invalid timestamp');return t;};
  let prev=-Infinity;
  return rows.map((row,i)=>{
    if(!Array.isArray(row)||row.length<6||row.length>7)throw Error('Row '+(i+1)+': expected timestamp, open, high, low, close, volume');
    const t=time(row[0]), [o,h,l,c,v]=row.slice(1,6).map((x,j)=>numeric(x,['open','high','low','close','volume'][j]));
    if(t<=prev)throw Error('Row '+(i+1)+': timestamps must be strictly increasing');
    if([o,h,l,c].some(x=>x<=0||x>1e8)||h<Math.max(o,c,l)||l>Math.min(o,c,h)||!Number.isSafeInteger(v)||v<0)throw Error('Row '+(i+1)+': invalid OHLC or volume');
    prev=t;return {t,o,h,l,c,v};
  });
}
function parse(text,format){
  if(typeof text!=='string'||!text.trim()||text.length>2000000)throw Error('Import a non-empty file up to 2 MB.');
  if(format==='json'){
    const obj=JSON.parse(text.replace(/^\uFEFF/,''));
    const rows=Array.isArray(obj)?obj:obj?.data?.candles;
    return normalize(rows);
  }
  if(format!=='csv')throw Error('Choose CSV or JSON.');
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(lines.length>20001)throw Error('Too many candles');
  const cells=line=>line.split(',').map(s=>s.trim().replace(/^"([^"]*)"$/,'$1'));
  const header=cells(lines.shift()).map(x=>x.toLowerCase());
  if(header.join(',')!=='timestamp,open,high,low,close,volume')throw Error('CSV header must be timestamp,open,high,low,close,volume');
  return normalize(lines.map(cells));
}
function demo(){
  let prev=50,seed=409;const rng=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};const round=x=>Math.round(x*100)/100;
  const rows=[];const t=Date.UTC(2025,0,2,3,45);for(let i=0;i<180;i++){const o=prev,c=round(Math.max(1,o+(rng()-.47)*.7)),h=round(Math.max(o,c)+rng()*.26),l=round(Math.min(o,c)-rng()*.24);rows.push([new Date(t+i*60000).toISOString(),o,h,l,c,1000+Math.floor(rng()*12000)]);prev=c;}return normalize(rows);
}
function indicators(rows){
  const sma=[],rsi=[];let sum=0,gain=0,loss=0;
  for(let i=0;i<rows.length;i++){sum+=rows[i].c;if(i>=20)sum-=rows[i-20].c;sma.push(i>=19?sum/20:null);if(i>0){const d=rows[i].c-rows[i-1].c,up=Math.max(0,d),down=Math.max(0,-d);if(i<=14){gain+=up;loss+=down;if(i===14){gain/=14;loss/=14}}else{gain=(gain*13+up)/14;loss=(loss*13+down)/14}}rsi.push(i<14?null:loss===0?(gain===0?50:100):100-100/(1+gain/loss));}
  return {sma,rsi};
}
function sliceVisible(rows,cursor,windowSize){if(!Array.isArray(rows)||!Number.isInteger(cursor)||cursor<0||cursor>=rows.length||!Number.isInteger(windowSize)||windowSize<1||windowSize>500)throw Error('Invalid chart range');const from=Math.max(0,cursor-windowSize+1);return {from,rows:rows.slice(from,cursor+1)};}
const api=Object.freeze({normalize,parse,demo,indicators,sliceVisible});if(typeof module==='object'&&module.exports)module.exports=api;else root.TrexMarket=api;
})(typeof globalThis==='object'?globalThis:this);
