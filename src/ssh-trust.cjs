'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{execFile}=require('node:child_process');
const {normalizeSSH,sshExecutable}=require('./setup-provision.cjs');
function fingerprint(key){if(typeof key!=='string'||key.length>18000||! /^[A-Za-z0-9+/]+={0,2}$/.test(key))throw Error('Invalid SSH public key');const b=Buffer.from(key,'base64');if(b.length<32||b.toString('base64').replace(/=+$/,'')!==key.replace(/=+$/,''))throw Error('Invalid SSH public key');return 'SHA256:'+crypto.createHash('sha256').update(b).digest('base64').replace(/=+$/,'')}
function matchKey(output,expected){if(!/^SHA256:[A-Za-z0-9+/]{43}$/.test(expected||''))throw Error('Enter the SHA256 host fingerprint verified in your server console');for(const line of String(output).split(/\r?\n/)){if(!line||line.startsWith('#'))continue;const fields=line.trim().split(/\s+/);if(fields.length<3||!['ssh-ed25519','ecdsa-sha2-nistp256','ecdsa-sha2-nistp384','ecdsa-sha2-nistp521','ssh-rsa'].includes(fields[1]))continue;try{if(fingerprint(fields[2])===expected)return {type:fields[1],key:fields[2]}}catch{}}throw Error('Host fingerprint mismatch. Stop and verify the host identity independently.')}
function bin(name){return path.join(path.dirname(sshExecutable()),name+(process.platform==='win32'?'.exe':''))}
function exec(exe,args){return new Promise((resolve,reject)=>{if(!fs.existsSync(exe))return reject(Error('OpenSSH host-key tools are unavailable. Verify and enroll the host manually.'));execFile(exe,args,{timeout:15000,maxBuffer:128000,windowsHide:true,shell:false},(err,stdout)=>{if(err&&!(exe===bin('ssh-keygen')&&err.code===1))return reject(Error('OpenSSH host-key lookup failed. Check the server and tools.'));resolve({stdout,code:err?.code||0})})})}
async function trustHost({ssh,expected,confirm,run=exec,home=os.homedir()}){
 const p=normalizeSSH(ssh),host=p.port===22?p.host:'['+p.host+']:'+p.port;
 // Validate independently obtained fingerprint before any network activity.
 if(!/^SHA256:[A-Za-z0-9+/]{43}$/.test(expected||''))throw Error('Enter a SHA256 fingerprint from the provider console, not from the unverified connection');
 const scanned=await run(bin('ssh-keyscan'),['-T','8','-p',String(p.port),p.host]);const key=matchKey(scanned.stdout,expected);
 const dir=path.join(home,'.ssh'),file=path.join(dir,'known_hosts');for(const f of [dir,file]){try{if(fs.lstatSync(f).isSymbolicLink())throw Error('Custom known_hosts path: enroll manually')}catch(e){if(e.code!=='ENOENT')throw e}}
 if(fs.existsSync(file)){if(!fs.statSync(file).isFile())throw Error('Invalid known_hosts file');const current=await run(bin('ssh-keygen'),['-F',host,'-f',file]);if(current.code===0){try{matchKey(current.stdout,expected);return {trusted:true,already:true}}catch{throw Error('An existing different host key is registered. Verify and resolve it manually; TREX will not replace trust records.')}}}
 if(!await confirm({host,expected}))throw Error('Host trust cancelled');
 // Only append the independently verified key; never remove or replace existing entries.
 fs.mkdirSync(dir,{recursive:true,mode:0o700});fs.appendFileSync(file,'\n'+host+' '+key.type+' '+key.key+'\n',{mode:0o600});return {trusted:true,already:false};
}
module.exports={fingerprint,matchKey,trustHost};
