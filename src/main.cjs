'use strict';
const {app,BrowserWindow,ipcMain,session}=require('electron');
const {join}=require('node:path');
const {readFileSync,writeFileSync,renameSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const {plan,transition,initial}=require('./core.cjs');
app.setName('TREX'); app.setPath('userData',join(app.getPath('appData'),'TREX'));
if(!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(()=>{
  const file=join(app.getPath('userData'),'paper-session.json');let state;
  try{state=JSON.parse(readFileSync(file,'utf8'));if(state.version!==1||!Array.isArray(state.journal)||!Array.isArray(state.watch)||!Array.isArray(state.log)||!Number.isSafeInteger(state.realized)||!Number.isSafeInteger(state.capital)||!Number.isSafeInteger(state.dailyRisk)||typeof state.halted!=='boolean')throw Error('Session corrupt');}
  catch(e){if(e.code==='ENOENT')state=initial();else{state=initial();state.halted=true;state.log=[{at:Date.now(),message:'Stored session could not be loaded. Entries disabled.'}];}}
  const html=join(__dirname,'renderer','index.html'),url=pathToFileURL(html).href;
  const win=new BrowserWindow({width:1360,height:900,minWidth:920,minHeight:660,backgroundColor:'#101114',icon:join(__dirname,'renderer','assets','trex.png'),title:'TREX • Trading workspace',webPreferences:{preload:join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}});
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
  function handle(channel,fn){ipcMain.handle(channel,(event,arg)=>{if(event.sender!==win.webContents||event.senderFrame?.url!==url)throw Error('Unauthorized IPC');try{return {ok:true,data:fn(arg)}}catch(e){return {ok:false,error:String(e.message).slice(0,200)}}});}
  handle('trex:state',()=>state);
  handle('trex:plan',input=>{const start=performance.now();const result=plan(input);return {...result,localMs:performance.now()-start}});
  handle('trex:act',action=>{const next=transition(state,action);writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});renameSync(file+'.tmp',file);state=next;return state;});
  win.loadFile(html);app.on('second-instance',()=>{if(win.isMinimized())win.restore();win.focus()});
});
app.on('window-all-closed',()=>app.quit());
