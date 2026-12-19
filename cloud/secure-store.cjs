'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
function keyFromHex(v){if(!/^[a-f0-9]{64}$/.test(v||''))throw Error('Set a separate 32-byte hexadecimal encryption key');return Buffer.from(v,'hex')}
function seal(value,key,context){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(context));
 const data=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);
 return JSON.stringify({v:1,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')});
}
function unseal(raw,key,context){
 const x=JSON.parse(raw);if(x.v!==1)throw Error('Unsupported encrypted data');
 const d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(x.iv,'base64'));d.setAAD(Buffer.from(context));d.setAuthTag(Buffer.from(x.tag,'base64'));
 return JSON.parse(Buffer.concat([d.update(Buffer.from(x.data,'base64')),d.final()]).toString('utf8'));
}
function atomic(file,data){const tmp=file+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';let fd;
 try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,data);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(tmp,file);if(process.platform!=='win32'){const dir=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}}}finally{if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(tmp)}catch{}}
}
function store(file,key,context){return {load(){try{return unseal(fs.readFileSync(file,'utf8'),key,context)}catch(e){if(e.code==='ENOENT')return null;throw Error('Encrypted store unavailable; inspect key and data before starting')}},save(x){atomic(file,seal(x,key,context))}}}
module.exports={keyFromHex,seal,unseal,atomic,store};
