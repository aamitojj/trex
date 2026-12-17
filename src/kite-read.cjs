'use strict';
const {createHash}=require('node:crypto');
const {makeStream}=require('./stream.cjs');
function credential(v){if(typeof v!=='string'||!/^[A-Za-z0-9_-]{8,256}$/.test(v))throw Error('Invalid credential format');return v}
function loginUrl(v){return 'https://kite.zerodha.com/connect/login?v=3&api_key='+encodeURIComponent(credential(v))}
function createClient({fetcher,clock=Date.now,checksum,timeout,socketFactory}){
 let session=null,busy=false,last=-Infinity,blocked=0,lastQuote=null;const stream=makeStream({socketFactory,clock});
 const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
 const str=v=>typeof v==='string'?v.slice(0,100):'';
 async function run(fn){if(busy)throw Error('Broker request already running');busy=true;try{return await fn()}finally{busy=false}}
 async function req(path,auth=session,form=null,json=null){
  if(clock()<blocked)throw Error('Rate limited; wait before retrying.');
  const headers={'X-Kite-Version':'3','Accept':'application/json'};
  if(auth)headers.Authorization='token '+auth.key+':'+auth.token;
  if(form)headers['Content-Type']='application/x-www-form-urlencoded';if(json)headers['Content-Type']='application/json';
  let res;try{res=await fetcher('https://api.kite.trade'+path,{method:form||json?'POST':'GET',headers,body:json?JSON.stringify(json):form?Object.entries(form).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&'):undefined,redirect:'error',signal:timeout()})}catch{throw Error('Broker request failed or timed out.')}
  if(res.status===401||res.status===403){if(auth===session){session=null;lastQuote=null;stream.stop();}throw Error('Authentication rejected or expired; reconnect or check permissions.')}
  if(res.status===429){blocked=clock()+30000;throw Error('Rate limited; retry after 30 seconds.')}
  if(!res.ok)throw Error('Broker HTTP '+res.status+'; check permissions or service status.');
  let j;try{const raw=await res.text();if(raw.length>4000000)throw Error();j=JSON.parse(raw)}catch{throw Error('Invalid broker response.')}
  if(j?.status!=='success'||j.data==null)throw Error('Broker request unsuccessful.');
  return j.data;
 }
 const list=(a,fn)=>{if(!Array.isArray(a))throw Error('Unexpected broker data');return {total:a.length,items:a.slice(0,200).map(fn)}};
 return {
  status:()=>({connected:!!session}),
  disconnect:()=>{if(busy)throw Error('Wait for current request');session=null;lastQuote=null;stream.stop();return {connected:false}},
  connect:input=>run(async()=>{const key=credential(input?.key);let token;if(input.mode==='request'){const request=credential(input.request),secret=credential(input.secret);const d=await req('/session/token',null,{api_key:key,request_token:request,checksum:checksum(key+request+secret)});token=credential(d.access_token)}else if(input.mode==='access')token=credential(input.token);else throw Error('Select authentication method');const candidate={key,token},p=await req('/user/profile',candidate);if(!str(p.user_id))throw Error('Profile could not be verified');stream.stop();lastQuote=null;session=candidate;return {userId:str(p.user_id),broker:str(p.broker)} }),
  snapshot:()=>run(async()=>{if(!session)throw Error('Connect Zerodha first');const f=await req('/user/margins/equity'),p=await req('/portfolio/positions'),o=await req('/orders');return {received:clock(),funds:{net:num(f.net),cash:num(f.available?.cash),available:num(f.available?.live_balance)},positions:list(p.net,x=>({symbol:str(x.tradingsymbol),exchange:str(x.exchange),qty:num(x.quantity),pnl:num(x.pnl)})),orders:list(o,x=>({symbol:str(x.tradingsymbol),side:str(x.transaction_type),status:str(x.status),qty:num(x.quantity),filled:num(x.filled_quantity)}))}}),
  margin:x=>run(async()=>{if(!session)throw Error('Connect Zerodha first');if(!x||!['NSE','BSE'].includes(x.exchange)||!['MIS','CNC'].includes(x.product)||!['BUY','SELL'].includes(x.side)||!Number.isInteger(x.qty)||x.qty<1||x.qty>1000000||!Number.isFinite(x.price)||x.price<=0||!/^[A-Z0-9][A-Z0-9&._-]{0,39}$/.test(x.symbol))throw Error('Invalid margin scenario');const d=await req('/margins/orders',session,null,[{exchange:x.exchange,tradingsymbol:x.symbol,transaction_type:x.side,variety:'regular',product:x.product,order_type:'LIMIT',quantity:x.qty,price:x.price,trigger_price:0}]);if(!Array.isArray(d)||!d[0]||num(d[0].total)===null)throw Error('Margin result unavailable');return {received:clock(),symbol:x.symbol,quantity:x.qty,product:x.product,total:num(d[0].total),charges:num(d[0].charges?.total)};}),
  streamStart:()=>{if(!session||!lastQuote)throw Error('Connect and retrieve a quote first');return stream.start({key:session.key,access:session.token,instrument:lastQuote.instrument,symbol:lastQuote.symbol})},
  streamStop:()=>stream.stop(),streamStatus:()=>stream.status(),
  quote:value=>run(async()=>{if(!session)throw Error('Connect Zerodha first');if(typeof value!=='string'||!/^(NSE|BSE):[A-Z0-9][A-Z0-9&._-]{0,39}$/.test(value))throw Error('Enter NSE:SYMBOL or BSE:SYMBOL');if(clock()-last<1100)throw Error('Wait one second between quotes');last=clock();const d=await req('/quote?i='+encodeURIComponent(value)),q=d[value];if(!q||num(q.last_price)===null)throw Error('Quote unavailable; check symbol and subscription');lastQuote={symbol:value,instrument:q.instrument_token};return {symbol:value,price:num(q.last_price),open:num(q.ohlc?.open),high:num(q.ohlc?.high),low:num(q.ohlc?.low),close:num(q.ohlc?.close),volume:num(q.volume),exchangeTime:str(q.timestamp),lastTradeTime:str(q.last_trade_time),received:clock()}})
 }
}
module.exports={credential,loginUrl,createClient:(opts={})=>createClient({fetcher:fetch,checksum:s=>createHash('sha256').update(s).digest('hex'),timeout:()=>AbortSignal.timeout(12000),socketFactory:url=>new WebSocket(url),...opts})};
