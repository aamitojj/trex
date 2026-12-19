'use strict';
const {app,BrowserWindow,ipcMain,session,shell,safeStorage}=require('electron');
const {join}=require('node:path');
const {readFileSync,writeFileSync,renameSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const {plan,transition,initial}=require('./core.cjs');
const {createExecution}=require('./execution.cjs');
const {makeAI,request}=require('./intelligence.cjs');
const {makeTomorrow}=require('./tomorrow.cjs');
const execution=createExecution({plan,transition,measure:()=>performance.now()});
const {createClient,loginUrl,credential}=require('./kite-read.cjs');
const {sandboxClient}=require('./sandbox.cjs');
const {defaultClient}=require('./cloud-client.cjs');
const {defaultTunnel}=require('./ssh-tunnel.cjs');
const smoke=process.argv.includes('--trex-smoke');
app.setName('TREX');app.setAppUserModelId('com.trex.terminal');app.setPath('userData',smoke?require('node:fs').mkdtempSync(join(require('node:os').tmpdir(),'trex-smoke-')):join(app.getPath('appData'),'TREX'));
if(!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(()=>{
  const file=join(app.getPath('userData'),'paper-session.json');let state;
  try{state=JSON.parse(readFileSync(file,'utf8'));if(state.version!==1||!Array.isArray(state.journal)||!Array.isArray(state.watch)||!Array.isArray(state.log)||!Number.isSafeInteger(state.realized)||!Number.isSafeInteger(state.capital)||!Number.isSafeInteger(state.dailyRisk)||typeof state.halted!=='boolean')throw Error('Session corrupt');}
  catch(e){if(e.code==='ENOENT')state=initial();else{state=initial();state.halted=true;state.log=[{at:Date.now(),message:'Stored session could not be loaded. Entries disabled.'}];}}
  try{state=execution.hydrate(state)}catch{state=execution.hydrate({...state,exec:undefined,halted:true});state.log.unshift({at:Date.now(),message:'Execution ledger inconsistent; entries halted. Inspect persisted session before trading.'})}
  const html=join(__dirname,'renderer','index.html'),url=pathToFileURL(html).href;
  const win=new BrowserWindow({width:1360,height:900,minWidth:920,minHeight:660,backgroundColor:'#101114',icon:join(__dirname,'renderer','assets','trex.png'),title:'TREX • Trading workspace',webPreferences:{preload:join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}});
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
  function handle(channel,fn){ipcMain.handle(channel,async(event,arg)=>{if(event.sender!==win.webContents||event.senderFrame?.url!==url)throw Error('Unauthorized IPC');try{return {ok:true,data:await fn(arg)}}catch(e){return {ok:false,error:String(e.message).slice(0,200)}}});}
  handle('trex:state',()=>state);
  handle('trex:plan',input=>{const start=performance.now();const result=plan(input);return {...result,localMs:performance.now()-start}});
  handle('trex:act',action=>{const next=execution.apply(state,action);if(next===state)return state;writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});renameSync(file+'.tmp',file);state=next;return state;});
  const kite=createClient(),keyFile=join(app.getPath('userData'),'kite-key.enc');
  const secure=async()=>process.platform==='win32'&&typeof safeStorage.isAsyncEncryptionAvailable==='function'&&await safeStorage.isAsyncEncryptionAvailable();
  handle('trex:kite-key',async()=>{try{return await secure()?credential((await safeStorage.decryptStringAsync(readFileSync(keyFile))).result):''}catch{return ''}});
  handle('trex:kite-login',async key=>{await shell.openExternal(loginUrl(key));return true});
  handle('trex:kite-connect',async input=>{const p=await kite.connect(input);let remembered=false;try{if(input.remember===true&&await secure()){const encrypted=await safeStorage.encryptStringAsync(credential(input.key));writeFileSync(keyFile+'.tmp',encrypted,{mode:0o600});renameSync(keyFile+'.tmp',keyFile);remembered=true}}catch{}return {...p,remembered}});
  handle('trex:kite-forget',()=>{require('node:fs').rmSync(keyFile,{force:true});return true});
  handle('trex:kite-snapshot',()=>kite.snapshot());handle('trex:kite-quote',v=>kite.quote(v));handle('trex:kite-status',()=>kite.status());handle('trex:kite-disconnect',()=>kite.disconnect());
  const intelligence=makeAI({request}),tomorrow=makeTomorrow({plan}),draftFile=join(app.getPath('userData'),'tomorrow-draft.json');
  handle('trex:ai-config',x=>{const r=intelligence.configure(x);workspaceExtra.preferences.models=r.providers;persistWorkspace();return r});handle('trex:ai-status',()=>intelligence.status());handle('trex:ai-chat',async x=>{const r=await intelligence.chat(x);if(researchSync){workspaceExtra.research=intelligence.status().history;persistWorkspace()}return r});handle('trex:ai-search',q=>intelligence.search(q));handle('trex:ai-clear',()=>{const r=intelligence.clear();if(researchSync){workspaceExtra.research=[];persistWorkspace()}return r});
  handle('trex:tomorrow-evaluate',x=>tomorrow.evaluate(x,state));
  handle('trex:tomorrow-save',x=>{const d=tomorrow.evaluate(x,state);writeFileSync(draftFile+'.tmp',JSON.stringify(x),{mode:0o600});renameSync(draftFile+'.tmp',draftFile);return d});
  handle('trex:tomorrow-load',()=>{try{const x=JSON.parse(readFileSync(draftFile,'utf8'));if(!x||!Array.isArray(x.candidates)||x.candidates.length>20)throw Error('Invalid draft');return x}catch(e){if(e.code==='ENOENT')return null;throw Error('Saved draft could not be read')}});
  if(smoke){const watchdog=setTimeout(()=>app.exit(2),30000);let failed=false;win.webContents.on('render-process-gone',()=>app.exit(3));win.webContents.on('console-message',(_e,details)=>{if(details?.level==='error'||details===3)failed=true});win.webContents.once('did-finish-load',async()=>{try{const ok=await win.webContents.executeJavaScript("(async()=>{const r=await window.trex.state();const p=await window.trex.plan({symbol:'DEMO',side:'BUY',entry:50,stop:49.95,target:50.2,tick:.05,capital:100000,risk:500,goal:1000,cost:.02});return r.ok&&p.ok&&p.data.qty===1999&&!!document.getElementById('learn')&&!!window.TrexMarket&&!!window.TrexLearn&&!!document.getElementById('identity')&&!!window.trex.accountStatus})()");clearTimeout(watchdog);app.exit(ok&&!failed?0:4)}catch{app.exit(5)}})}
  handle('trex:kite-margin',x=>{const p=plan(x.input);if(!p.qty)throw Error('No feasible paper quantity');return kite.margin({symbol:p.symbol,side:p.side,qty:p.qty,price:p.entry/100,exchange:x.exchange,product:x.product})});
  handle('trex:stream-start',()=>kite.streamStart());handle('trex:stream-stop',()=>kite.streamStop());handle('trex:stream-status',()=>kite.streamStatus());app.on('before-quit',()=>kite.streamStop());
  const sandbox=sandboxClient();handle('trex:sandbox-login',async()=>{await shell.openExternal('https://sandbox.kite.trade/connect/login?api_key=sandboxdemo');return true});handle('trex:sandbox-connect',x=>sandbox.connect(x));handle('trex:sandbox-status',()=>sandbox.status());handle('trex:sandbox-list',()=>sandbox.list());handle('trex:sandbox-place',x=>sandbox.place(x));handle('trex:sandbox-cancel',id=>sandbox.cancel(id));handle('trex:sandbox-disconnect',()=>sandbox.disconnect());
  const receiptFile=join(app.getPath('userData'),'cloud-pending.json');let cloud;
  try{cloud=defaultClient({loadPending:()=>{try{const d=JSON.parse(readFileSync(receiptFile,'utf8'));if(d!==null&&(!d.id||!d.serverId||!d.url||!d.action||!Number.isSafeInteger(d.expiresAt)))throw Error('Invalid recovery file');return d}catch(e){if(e.code==='ENOENT')return null;throw e}},savePending:x=>{const fs=require('node:fs');const fd=fs.openSync(receiptFile+'.tmp','w',0o600);try{fs.writeFileSync(fd,JSON.stringify(x));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}renameSync(receiptFile+'.tmp',receiptFile)}})}catch{cloud=null}
  const cl=()=>{if(!cloud)throw Error('CloudLink recovery file invalid; inspect before reconnecting');return cloud};
  handle('trex:cloud-config',x=>cl().configure(x));handle('trex:cloud-status',()=>cl().status());handle('trex:cloud-refresh',()=>cl().refresh());handle('trex:cloud-command',x=>cl().command(x));handle('trex:cloud-reconcile',()=>cl().reconcile());handle('trex:cloud-ip',()=>cl().checkIP());handle('trex:cloud-disconnect',()=>cl().disconnect());
  const tunnel=defaultTunnel();handle('trex:tunnel-start',x=>tunnel.start(x));handle('trex:tunnel-stop',()=>tunnel.stop());handle('trex:tunnel-status',()=>tunnel.status());app.on('before-quit',()=>tunnel.stop());
  handle('trex:cloud-live',x=>cl().live(x));
  const {makeAccountClient}=require('./account-client.cjs'),{emptyWorkspace,validateWorkspace}=require('./workspace.cjs'),{atomic}=require('../cloud/secure-store.cjs');
  const fs=require('node:fs'),accountFile=join(app.getPath('userData'),'account-session.enc'),workspaceFile=join(app.getPath('userData'),'workspace-cache.enc'),deviceFile=join(app.getPath('userData'),'workspace-device.json');
  fs.mkdirSync(app.getPath('userData'),{recursive:true});let deviceId;try{deviceId=JSON.parse(readFileSync(deviceFile,'utf8')).id;if(!/^[a-f0-9-]{36}$/.test(deviceId))throw Error('Invalid local device ID')}catch(e){if(e.code!=='ENOENT')throw e;deviceId=require('node:crypto').randomUUID();atomic(deviceFile,JSON.stringify({id:deviceId}))}
  let workspaceExtra=emptyWorkspace(),researchSync=false,workspaceSave=Promise.resolve(),workspaceError=null;
  async function readSecure(path){try{if(!await secure())return null;return JSON.parse((await safeStorage.decryptStringAsync(readFileSync(path))).result)}catch(e){if(e.code==='ENOENT')return null;throw Error('Encrypted local cache could not be read')}}
  async function writeSecure(path,x){if(x===null){fs.rmSync(path,{force:true});return}if(!await secure())throw Error('Windows secure storage unavailable; disable remember session');const encrypted=await safeStorage.encryptStringAsync(JSON.stringify(x));atomic(path,encrypted)}
  function persistWorkspace(){const copy=structuredClone({extra:workspaceExtra,researchSync});workspaceSave=workspaceSave.catch(()=>{}).then(async()=>{if(await secure())await writeSecure(workspaceFile,copy)});workspaceSave.catch(()=>{});}
  function currentWorkspace(){if(workspaceError)throw Error(workspaceError);const previous=workspaceExtra.archives.find(x=>x.device===deviceId);const journal=state.journal.slice(0,200);const archives=workspaceExtra.archives.filter(x=>x.device!==deviceId);if(journal.length)archives.unshift({device:deviceId,at:previous&&JSON.stringify(previous.journal)===JSON.stringify(journal)?previous.at:(journal[0]?.at||Date.now()),journal});
   let draft=null;try{draft=JSON.parse(readFileSync(draftFile,'utf8'))}catch(e){if(e.code!=='ENOENT')throw Error('Local draft cannot be read')}
   return validateWorkspace({...workspaceExtra,watch:state.watch,draft,archives:archives.slice(0,20),preferences:{...workspaceExtra.preferences,capital:workspaceExtra.preferences.capital,risk:workspaceExtra.preferences.risk}})
  }
  function applyWorkspace(data){const next={...state,watch:data.watch};atomic(file,JSON.stringify(next));state=next;if(data.draft!==null)atomic(draftFile,JSON.stringify(data.draft));else fs.rmSync(draftFile,{force:true});workspaceExtra=data;persistWorkspace()}
  const account=makeAccountClient({open:u=>shell.openExternal(u),readLocal:currentWorkspace,applyLocal:applyWorkspace,loadCache:()=>readSecure(accountFile),saveCache:x=>writeSecure(accountFile,x)});
  const ready=(async()=>{try{const x=await readSecure(workspaceFile);if(x){workspaceExtra=validateWorkspace(x.extra);researchSync=x.researchSync===true}}catch(e){workspaceError='Encrypted workspace cache cannot be read. Inspect or restore local cache before syncing.';return}try{await account.restore()}catch{}})();
  function acct(channel,fn){handle('trex:account-'+channel,async x=>{await ready;return fn(x)})}
  acct('status',async()=>{let local,localError;try{local=currentWorkspace()}catch(e){local=emptyWorkspace();localError=e.message}return {...account.view(),researchSync,secureCache:await secure(),local,localError}});
  acct('login',x=>account.login(x));acct('refresh',()=>account.refresh());acct('approve',x=>account.approve(x));acct('revoke',async x=>{const v=await account.revoke(x);if(!v.configured)cl().forgetConnection();return v});acct('logout',async()=>{const x=await account.logout();cl().forgetConnection();return x});acct('forget',async()=>{const x=await account.forget();cl().forgetConnection();return x});acct('sync',x=>account.sync(x));acct('auto',x=>account.setAuto(x));
  acct('research',v=>{researchSync=v===true;persistWorkspace();return researchSync});
  acct('learn',x=>{if(typeof x!=='string'||x.length>4000)throw Error('Invalid learning summary');workspaceExtra.learning=[{at:Date.now(),summary:x},...workspaceExtra.learning].slice(0,20);persistWorkspace();return true});
  acct('preferences',x=>{if(!x||!Number.isFinite(x.capital)||x.capital<=0||!Number.isFinite(x.risk)||x.risk<=0||x.risk>x.capital)throw Error('Invalid preference values');workspaceExtra.preferences={...workspaceExtra.preferences,capital:x.capital,risk:x.risk};persistWorkspace();return true});
  acct('trade',async()=>{const p=account.profile();cl().configure({primary:p});return cl().refresh()});
  const accountTimer=setInterval(()=>account.tick(),20000);accountTimer.unref();app.on('before-quit',()=>clearInterval(accountTimer));
  win.loadFile(html);app.on('second-instance',()=>{if(win.isMinimized())win.restore();win.focus()});
});
app.on('window-all-closed',()=>app.quit());
