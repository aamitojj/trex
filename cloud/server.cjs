'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net');
const {plan,transition,initial}=require('../src/core.cjs'),{createExecution}=require('../src/execution.cjs'),{createCloudEngine}=require('../src/cloud-core.cjs');
const {performance}=require('node:perf_hooks');
const {setupLive}=require('./live-adapter.cjs');
function config(env){const token=env.TREX_CLOUD_TOKEN,id=env.TREX_SERVER_ID,role=env.TREX_ROLE||'primary',port=Number(env.TREX_PORT||8787),expected=(env.TREX_EXPECTED_IP||'').split(',').map(x=>x.trim()).filter(Boolean);if(!/^[a-f0-9]{64}$/.test(token||'')||!id||!/^[A-Za-z0-9_-]{16,80}$/.test(id)||!['primary','standby'].includes(role)||!Number.isInteger(port)||port<1024||port>65535||expected.length>2||expected.some(x=>!net.isIP(x)))throw Error('Set TREX_CLOUD_TOKEN (64 hex), TREX_SERVER_ID, valid port/role and optional expected IPs');return {token,id,role,port,expected,dir:path.resolve(env.TREX_DATA_DIR||'./cloud-data')}}
function makeHandler({engine,token,expected=[],live=null,egress=async()=>{const r=await fetch('https://api.ipify.org',{signal:AbortSignal.timeout(5000),redirect:'error'});if(!r.ok)throw Error('IP check unavailable');const ip=(await r.text()).trim();if(!net.isIP(ip))throw Error('Invalid IP response');return ip},clock=Date.now}){
 const expectedToken=crypto.createHash('sha256').update('Bearer '+token).digest();let lastIP=null,checking=false,ipAttempt=-Infinity,rateStart=0,rateCount=0;
 function respond(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
 async function body(req){if(req.headers['content-type']!=='application/json')throw Object.assign(Error('JSON required'),{status:415});let bytes=0,parts=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>16384)throw Object.assign(Error('Body too large'),{status:413});parts.push(chunk)}try{return JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw Object.assign(Error('Invalid JSON'),{status:400})}}
 return async(req,res)=>{try{
  if(req.headers.origin||req.headers['sec-fetch-site'])return respond(res,403,{ok:false,error:'Browser access disabled'});
  const actual=crypto.createHash('sha256').update(String(req.headers.authorization||'')).digest();
  if(!crypto.timingSafeEqual(actual,expectedToken))return respond(res,401,{ok:false,error:'Unauthorized'});
  if(clock()-rateStart>=1000){rateStart=clock();rateCount=0}if(++rateCount>20)return respond(res,429,{ok:false,error:'Rate limit'});
  let data;
  if(req.method==='GET'&&req.url==='/v1/status')data={...engine.snapshot(),egress:lastIP,expectedIPs:expected};
  else if(req.method==='GET'&&/^\/v1\/receipt\/[A-Za-z0-9_-]{16,80}$/.test(req.url))data=engine.receipt(req.url.split('/').at(-1));
  else if(req.method==='POST'&&req.url==='/v1/preview')data=engine.preview(await body(req));
  else if(req.method==='POST'&&req.url==='/v1/command')data=engine.command(await body(req));
  else if(req.method==='POST'&&req.url==='/v1/check-ip'){await body(req);if(checking||clock()-ipAttempt<30000)return respond(res,429,{ok:false,error:'Wait 30 seconds between IP checks'});checking=true;ipAttempt=clock();try{const ip=await egress();lastIP={ip,at:clock(),matches:expected.length?expected.includes(ip):null};data=lastIP}catch{lastIP=null;throw Object.assign(Error('Egress IP check failed'),{status:503})}finally{checking=false}}
  else if(req.method==='POST'&&/^\/v1\/live\/(status|preview|submit|reconcile|halt|cancel)$/.test(req.url)){if(!live)return respond(res,403,{ok:false,error:'Live orders disabled on server'});data=await live(req.url.split('/').at(-1),await body(req));}
  else return respond(res,404,{ok:false,error:'Unknown route'});
  respond(res,200,{ok:true,data});
 }catch(e){respond(res,Number.isInteger(e.status)?e.status:400,{ok:false,error:String(e.message).slice(0,200)})}};
}
function start(env=process.env){const c=config(env);fs.mkdirSync(c.dir,{recursive:true,mode:0o700});const file=path.join(c.dir,'ledger.json');const lock=path.join(c.dir,'server.lock');const fd=fs.openSync(lock,'wx',0o600);fs.writeFileSync(fd,String(process.pid));fs.closeSync(fd);const cleanup=()=>{try{fs.unlinkSync(lock)}catch{}};process.on('exit',cleanup);
 const load=()=>{try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}};
 const save=db=>{const tmp=file+'.tmp',f=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(f,JSON.stringify(db));fs.fsyncSync(f)}finally{fs.closeSync(f)}fs.renameSync(tmp,file);const d=fs.openSync(c.dir,'r');try{fs.fsyncSync(d)}finally{fs.closeSync(d)}};
 const engine=createCloudEngine({execution:createExecution({plan,transition,measure:()=>performance.now()}),initial,plan,load,save,hash:s=>crypto.createHash('sha256').update(s).digest('hex'),serverId:c.id,role:c.role});const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},makeHandler({engine,token:c.token,expected:c.expected,live:setupLive(env,c)}));server.maxConnections=32;server.keepAliveTimeout=5000;server.on('error',()=>{console.error('CloudLink could not start');process.exit(1)});server.listen(c.port,'127.0.0.1',()=>console.log('TREX CloudLink '+c.role+' listening on loopback port '+c.port+'; paper engine and optional gated live mode'));for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>server.close(()=>process.exit(0)));return server}
if(require.main===module)start();module.exports={config,makeHandler,start};
