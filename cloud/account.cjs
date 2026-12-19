'use strict';
const crypto=require('node:crypto');
const {validateWorkspace}=require('../src/workspace.cjs');
const hash=x=>crypto.createHash('sha256').update(String(x||'')).digest('hex');
const equal=(a,b)=>crypto.timingSafeEqual(Buffer.from(hash(a)),Buffer.from(hash(b)));
const token=()=>crypto.randomBytes(32).toString('hex');
const fail=(s,status=400)=>Object.assign(Error(s),{status});
const SESSION=7*86400000,PENDING=15*60000;
function makeAccount({google,load,save,bootstrap,serverId,clock=Date.now}){
 if(!/^[a-f0-9]{64}$/.test(bootstrap||''))throw Error('Set separate TREX_DEVICE_RECOVERY token');
 let db=load(),faulted=false;
 if(db===null){db={v:1,serverId,devices:[],audit:[],revision:0,workspace:null,ownerSub:null};save(db)}
 if(db.v!==1||db.serverId!==serverId||!Array.isArray(db.devices)||!Array.isArray(db.audit)||!Number.isSafeInteger(db.revision)||db.revision<0)throw Error('Invalid account store');
 if(db.workspace!==null)validateWorkspace(db.workspace);
 const flows=new Map();
 function commit(next){if(faulted)throw fail('Account store fenced',503);try{save(next);db=next}catch{faulted=true;throw fail('Account storage unavailable; requests fenced',503)}}
 function event(next,action,id){return {...next,audit:[{at:clock(),action,device:id},...next.audit].slice(0,300)}}
 function auth(secret,approved=true){if(faulted)throw fail('Account store fenced',503);if(!/^[a-f0-9]{64}$/.test(secret||''))throw fail('Sign in required',401);const h=hash(secret),d=db.devices.find(x=>equal(x.hash,h));if(!d||d.expires<=clock()||d.status==='revoked')throw fail('Session expired or revoked',401);if(approved&&d.status!=='approved')throw fail('Device approval required',403);return d}
 function publicDevice(d){return {id:d.id,label:d.label,created:d.created,expires:d.expires,status:d.status}}
 function view(d){return {serverId,email:d.email,device:publicDevice(d),devices:d.status==='approved'?db.devices.filter(x=>x.expires>clock()&&x.status!=='revoked').map(publicDevice):[],audit:d.status==='approved'?db.audit.slice(0,100):[],revision:db.revision,hasWorkspace:db.workspace!==null}}
 function toggle(d,id,status){const target=db.devices.find(x=>x.id===id&&x.expires>clock()&&x.status!=='revoked');if(!target)throw fail('Device not found',404);if(status==='approved'&&target.status!=='pending')throw fail('Device is not pending');const devices=db.devices.map(x=>x.id===id?{...x,status,expires:status==='approved'?clock()+SESSION:x.expires}:x);commit(event({...db,devices},status,id));return status==='revoked'&&d.id===id?{signedOut:true}:view(authById(d.id))}
 function authById(id){const d=db.devices.find(x=>x.id===id);if(!d)throw fail('Device missing');return d}
 async function route(name,secret,input={}){
  if(faulted)throw fail('Account store fenced',503);
  if(name==='start'){for(const [k,f] of flows)if(f.expires<=clock())flows.delete(k);if(flows.size>=20)throw fail('Too many sign-in attempts; wait five minutes',429);const f=google.start(input.redirect),id=token();flows.set(id,{...f,expires:clock()+300000});return {id,url:f.url,state:f.state,serverId}}
  if(name==='finish'){const f=flows.get(input.id);flows.delete(input.id);if(!f||f.expires<=clock()||!equal(input.state,f.state))throw fail('Sign-in expired or invalid',401);const user=await google.finish(f,input.code);const isRecovery=equal(input.recovery,bootstrap);if(db.ownerSub&&db.ownerSub!==user.sub)throw fail('Google account does not match the enrolled owner',403);if(!db.ownerSub&&!isRecovery)throw fail('First sign-in requires the server recovery token',403);const devices=db.devices.filter(x=>x.expires>clock()&&x.status!=='revoked');if(devices.length>=20)throw fail('Revoke an old device first',409);const raw=token(),id=crypto.randomUUID(),label=String(input.label||'Desktop').trim().slice(0,80)||'Desktop';const approved=isRecovery;const d={id,label,hash:hash(raw),email:user.email,created:clock(),expires:clock()+(approved?SESSION:PENDING),status:approved?'approved':'pending'};commit(event({...db,ownerSub:user.sub,devices:[...devices,d]},approved?'recovery-enrollment':'approval-requested',id));return {token:raw,...view(d)}}
  const d=auth(secret,name!=='session'&&name!=='logout');
  if(name==='session')return view(d);
  if(name==='approve')return toggle(d,input.id,'approved');
  if(name==='revoke'||name==='logout')return toggle(d,name==='logout'?d.id:input.id,'revoked');
  if(name==='workspace-get')return {revision:db.revision,data:db.workspace};
  if(name==='workspace-put'){if(input.revision!==db.revision)throw fail('Workspace revision conflict; fetch and review',409);const workspace=validateWorkspace(input.data);if(JSON.stringify(workspace)===JSON.stringify(db.workspace))return {revision:db.revision,data:db.workspace};commit(event({...db,revision:db.revision+1,workspace},'workspace-sync',d.id));return {revision:db.revision,data:db.workspace}}
  throw fail('Unknown account operation',404)
 }
 return {route,auth,snapshot:()=>structuredClone(db)};
}
module.exports={makeAccount};
