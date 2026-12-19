'use strict';
const {workerData,parentPort}=require('node:worker_threads'),{makeArchive}=require('./jiv-history.cjs');
(async()=>{try{const r=await makeArchive({dir:workerData.dir,kite:null,clock:()=>workerData.now}).analyze(workerData.selection);parentPort.postMessage({ok:true,data:r})}catch(e){parentPort.postMessage({ok:false,error:String(e.message).slice(0,200)})}})();
