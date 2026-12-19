'use strict';
const fs=require('node:fs'),path=require('node:path'),{seal,atomic}=require('./secure-store.cjs');
function startBackup({dir,key,context,source,clock=Date.now,interval=3600000}){
 if(!dir)return null;fs.mkdirSync(dir,{recursive:true,mode:0o700});let result={last:null,error:null};
 const run=()=>{try{const day=new Date(clock()).toISOString().slice(0,10),file=path.join(dir,'trex-'+day+'.enc');const files=fs.readdirSync(dir).filter(x=>/^trex-\d{4}-\d{2}-\d{2}\.enc$/.test(x)).sort();if(!fs.existsSync(file)){atomic(file,seal({v:1,at:clock(),...source()},key,context));}result={last:fs.statSync(file).mtimeMs,error:null};for(const old of files.slice(0,-29))if(old!==path.basename(file))fs.unlinkSync(path.join(dir,old))}catch{result={...result,error:'Backup failed; check mounted destination and permissions'}}return {...result}};
 run();const timer=setInterval(run,interval);timer.unref();return {run,status:()=>({...result}),stop:()=>clearInterval(timer)};
}
module.exports={startBackup};
