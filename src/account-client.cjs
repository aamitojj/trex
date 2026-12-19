'use strict';
const http=require('node:http'),{URL}=require('node:url');
const {emptyWorkspace,validateWorkspace,mergeWorkspace,same}=require('./workspace.cjs');
function endpoint(s){const u=new URL(s);if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&u.hostname==='127.0.0.1'))throw Error('Use trusted HTTPS or a verified SSH tunnel');return u.origin}
async function request(url,token,route,body){let r;try{r=await fetch(url+'/v2/account/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body||{}),redirect:'error',signal:AbortSignal.timeout(15000)})}catch{throw Error('Account server unavailable; local data retained')}const str=await r.text();if(str.length>3000000)throw Error('Account response too large');const j=JSON.parse(str);if(!r.ok||j.ok!==true)throw Object.assign(Error(typeof j.error==='string'?j.error:'Account request failed'),{status:r.status});return j.data}
async function browserLogin({open,begin,finish,timeout=300000}){
 let flow,resolve,reject,timer;const result=new Promise((a,b)=>{resolve=a;reject=b});result.catch(()=>{});
 const srv=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');res.setHeader('Content-Type','text/plain; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'none'");
 if(req.method!=='GET'||u.pathname!=='/oauth/callback'||!flow||u.searchParams.get('state')!==flow.state){res.writeHead(400);return res.end('Invalid sign-in callback. Return to TREX.')}
 const code=u.searchParams.get('code');if(!code){res.writeHead(400);res.end('Sign-in cancelled.');reject(Error('Google sign-in cancelled'));return}
 res.end('Authorization received. Return to TREX for verification and device approval.');resolve(code)});
 srv.requestTimeout=5000;srv.headersTimeout=5000;
 try{await new Promise((a,b)=>{srv.once('error',b);srv.listen(0,'127.0.0.1',a)});flow=await begin('http://127.0.0.1:'+srv.address().port+'/oauth/callback');const url=new URL(flow.url);if(url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth'||url.searchParams.get('state')!==flow.state)throw Error('Unexpected sign-in URL');
 timer=setTimeout(()=>reject(Error('Google sign-in timed out')),timeout);await open(url.href);const code=await result;return await finish(flow,code)
 }finally{clearTimeout(timer);srv.closeAllConnections();srv.close()}
}
function makeAccountClient({open,readLocal,applyLocal,loadCache=async()=>null,saveCache=async()=>{},transport=request,onChange=()=>{}}){
 let profile=null,session=null,base=null,busy=false,networkPaused=false,lastSync=null,error=null,conflicts=[],conflictContext=null,conflictDetails=null,backup=null,auto=false,remember=false,cacheKey=null;
 const view=()=>({session,configured:!!profile,url:profile?.url||'',serverId:profile?.id||null,busy,lastSync,error,conflicts,conflictDetails,backup,auto,remember});
 const emit=()=>onChange(view());
 async function cache(){if(!remember)return;await saveCache(profile?{profile,base,cacheKey,auto}:null)}
 async function run(fn){if(busy)throw Error('Account operation already active');busy=true;error=null;emit();try{return await fn()}catch(e){error=e.message;if(e.status===401){session=null;profile=null;base=null;cacheKey=null;auto=false;await saveCache(null).catch(()=>{})}throw e}finally{busy=false;emit()}}
 const req=(route,x)=>{if(!profile)throw Error('Sign in first');return transport(profile.url,profile.token,route,x)};
 async function refresh(){session=await req('session');if(session.serverId!==profile.id)throw Error('Server identity changed');if(session.device.status==='approved'){try{backup=await req('backup-status')}catch{backup=null}}return view()}
 function approved(){if(!profile||session?.device?.status!=='approved')throw Error('Approved device required')}
 async function syncImpl(choice){await refresh();approved();const remote=await req('workspace-get');const local=validateWorkspace(readLocal(session.device.id));const remoteData=remote.data===null?emptyWorkspace():validateWorkspace(remote.data);const m=mergeWorkspace(base||emptyWorkspace(),local,remoteData);
 const prior=conflictContext;conflicts=m.conflicts;conflictContext=conflicts.length?{revision:remote.revision,local}:null;conflictDetails=conflicts.length?Object.fromEntries(conflicts.map(k=>[k,{local:local[k],cloud:remoteData[k]}])):null;
 if(conflicts.length&&(!['local','cloud'].includes(choice)||!prior||prior.revision!==remote.revision||!same(prior.local,local)))throw Error('Concurrent edits: '+conflicts.join(', ')+'. Review current versions; choose again.');
 if(choice==='cloud')for(const k of conflicts)m.data[k]=remoteData[k];
 if(!same(local,validateWorkspace(readLocal(session.device.id))))throw Error('Workspace changed during sync; retry');
 const next=remote.data===null||!same(m.data,remoteData)?await req('workspace-put',{revision:remote.revision,data:m.data}):remote;
 if(!same(local,validateWorkspace(readLocal(session.device.id))))throw Error('Local edits during sync retained; retry');
 if(!same(local,next.data))applyLocal(validateWorkspace(next.data),local);base=validateWorkspace(next.data);lastSync=Date.now();conflicts=[];conflictContext=null;conflictDetails=null;await cache();return view()
 }
 return {view,profile:()=>{approved();return {url:profile.url,id:profile.id,token:profile.token}},
 login:x=>run(async()=>{networkPaused=false;if(profile)throw Error('Sign out before switching servers');const url=endpoint(x.url),id=String(x.id||'');if(!/^[A-Za-z0-9_-]{16,80}$/.test(id))throw Error('Enter the verified server ID');const signed=await browserLogin({open,begin:async redirect=>{const f=await transport(url,null,'start',{redirect});if(f.serverId!==id)throw Error('Server identity mismatch');return f},finish:(f,code)=>transport(url,null,'finish',{id:f.id,state:f.state,code,label:x.label,recovery:x.recovery})});if(signed.serverId!==id||! /^[a-f0-9]{64}$/.test(signed.token||''))throw Error('Invalid sign-in response');const {token,...safe}=signed;profile={url,id,token};session=safe;cacheKey=id;remember=x.remember===true;auto=x.auto===true;lastSync=null;base=null;conflicts=[];conflictContext=null;conflictDetails=null;await cache();if(session.device.status==='approved'&&auto)await syncImpl();return view()}),
 restore:(expected,connect=true)=>run(async()=>{const c=await loadCache();if(!c)return view();const p=c.profile;if(!p||endpoint(p.url)!==p.url||! /^[a-f0-9]{64}$/.test(p.token)||c.cacheKey!==p.id)throw Error('Saved session invalid');if(expected&&(p.id!==expected.id||p.url!==expected.url))throw Error('Remembered account is for another server; sign in manually');profile=p;cacheKey=c.cacheKey;base=c.base?validateWorkspace(c.base):null;auto=c.auto===true;remember=true;networkPaused=!connect;if(!connect)return view();await refresh();if(auto&&session.device.status==='approved')await syncImpl();return view()}),
 refresh:()=>run(async()=>{networkPaused=false;await refresh();return view()}),pauseNetwork:()=>{networkPaused=true},resumeNetwork:()=>{networkPaused=false},
 approve:id=>run(async()=>{approved();session=await req('approve',{id});return view()}),
 revoke:id=>run(async()=>{approved();const v=await req('revoke',{id});if(v.signedOut){profile=null;session=null;base=null;auto=false;await saveCache(null)}else session=v;return view()}),
 logout:()=>run(async()=>{if(profile)await req('logout');profile=null;session=null;base=null;cacheKey=null;auto=false;await saveCache(null);return view()}),
 forget:()=>run(async()=>{profile=null;session=null;base=null;cacheKey=null;auto=false;await saveCache(null);return view()}),
 sync:choice=>run(()=>{networkPaused=false;return syncImpl(choice)}),
 setAuto:v=>run(async()=>{auto=v===true;await cache();return view()}),
 tick:async()=>{if(!busy&&profile&&!networkPaused)try{await run(async()=>{await refresh();if(auto&&session.device.status==='approved'&&!conflicts.length)await syncImpl()})}catch{}}
 }
}
module.exports={endpoint,request,browserLogin,makeAccountClient};
