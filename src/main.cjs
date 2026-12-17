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
  handle('trex:ai-config',x=>intelligence.configure(x));handle('trex:ai-status',()=>intelligence.status());handle('trex:ai-chat',x=>intelligence.chat(x));handle('trex:ai-search',q=>intelligence.search(q));handle('trex:ai-clear',()=>intelligence.clear());
  handle('trex:tomorrow-evaluate',x=>tomorrow.evaluate(x,state));
  handle('trex:tomorrow-save',x=>{const d=tomorrow.evaluate(x,state);writeFileSync(draftFile+'.tmp',JSON.stringify(x),{mode:0o600});renameSync(draftFile+'.tmp',draftFile);return d});
  handle('trex:tomorrow-load',()=>{try{const x=JSON.parse(readFileSync(draftFile,'utf8'));if(!x||!Array.isArray(x.candidates)||x.candidates.length>20)throw Error('Invalid draft');return x}catch(e){if(e.code==='ENOENT')return null;throw Error('Saved draft could not be read')}});
  if(smoke){const watchdog=setTimeout(()=>app.exit(2),30000);let failed=false;win.webContents.on('render-process-gone',()=>app.exit(3));win.webContents.on('console-message',(_e,details)=>{if(details?.level==='error'||details===3)failed=true});win.webContents.once('did-finish-load',async()=>{try{const ok=await win.webContents.executeJavaScript("(async()=>{const r=await window.trex.state();const p=await window.trex.plan({symbol:'DEMO',side:'BUY',entry:50,stop:49.95,target:50.2,tick:.05,capital:100000,risk:500,goal:1000,cost:.02});return r.ok&&p.ok&&p.data.qty===1999&&!!document.getElementById('learn')&&!!window.TrexMarket&&!!window.TrexLearn})()");clearTimeout(watchdog);app.exit(ok&&!failed?0:4)}catch{app.exit(5)}})}
  handle('trex:kite-margin',x=>{const p=plan(x.input);if(!p.qty)throw Error('No feasible paper quantity');return kite.margin({symbol:p.symbol,side:p.side,qty:p.qty,price:p.entry/100,exchange:x.exchange,product:x.product})});
  handle('trex:stream-start',()=>kite.streamStart());handle('trex:stream-stop',()=>kite.streamStop());handle('trex:stream-status',()=>kite.streamStatus());app.on('before-quit',()=>kite.streamStop());
  const sandbox=sandboxClient();handle('trex:sandbox-login',async()=>{await shell.openExternal('https://sandbox.kite.trade/connect/login?api_key=sandboxdemo');return true});handle('trex:sandbox-connect',x=>sandbox.connect(x));handle('trex:sandbox-status',()=>sandbox.status());handle('trex:sandbox-list',()=>sandbox.list());handle('trex:sandbox-place',x=>sandbox.place(x));handle('trex:sandbox-cancel',id=>sandbox.cancel(id));handle('trex:sandbox-disconnect',()=>sandbox.disconnect());
  const receiptFile=join(app.getPath('userData'),'cloud-pending.json');let cloud;
  try{cloud=defaultClient({loadPending:()=>{try{const d=JSON.parse(readFileSync(receiptFile,'utf8'));if(d!==null&&(!d.id||!d.serverId||!d.url||!d.action||!Number.isSafeInteger(d.expiresAt)))throw Error('Invalid recovery file');return d}catch(e){if(e.code==='ENOENT')return null;throw e}},savePending:x=>{const fs=require('node:fs');const fd=fs.openSync(receiptFile+'.tmp','w',0o600);try{fs.writeFileSync(fd,JSON.stringify(x));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}renameSync(receiptFile+'.tmp',receiptFile)}})}catch{cloud=null}
  const cl=()=>{if(!cloud)throw Error('CloudLink recovery file invalid; inspect before reconnecting');return cloud};
  handle('trex:cloud-config',x=>cl().configure(x));handle('trex:cloud-status',()=>cl().status());handle('trex:cloud-refresh',()=>cl().refresh());handle('trex:cloud-command',x=>cl().command(x));handle('trex:cloud-reconcile',()=>cl().reconcile());handle('trex:cloud-ip',()=>cl().checkIP());handle('trex:cloud-disconnect',()=>cl().disconnect());
  const tunnel=defaultTunnel();handle('trex:tunnel-start',x=>tunnel.start(x));handle('trex:tunnel-stop',()=>tunnel.stop());handle('trex:tunnel-status',()=>tunnel.status());app.on('before-quit',()=>tunnel.stop());
  handle('trex:cloud-live',x=>cl().live(x));
  win.loadFile(html);app.on('second-instance',()=>{if(win.isMinimized())win.restore();win.focus()});
});
app.on('window-all-closed',()=>app.quit());
