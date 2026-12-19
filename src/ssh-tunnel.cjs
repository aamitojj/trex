'use strict';
const {spawn}=require('node:child_process'),{join,isAbsolute}=require('node:path'),{existsSync}=require('node:fs');
function sshArgs(x){
 if(!x||typeof x.host!=='string'||!/^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/.test(x.host)||typeof x.user!=='string'||!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(x.user)||!Number.isInteger(x.port)||x.port<1||x.port>65535||!Number.isInteger(x.localPort)||x.localPort<1024||x.localPort>65535||!Number.isInteger(x.remotePort)||x.remotePort<1024||x.remotePort>65535)throw Error('Invalid SSH host, username or port');
 if(x.identityFile!==undefined&&x.identityFile!==null&&(typeof x.identityFile!=='string'||!isAbsolute(x.identityFile)||/[\x00-\x1f]/.test(x.identityFile)||x.identityFile.length>4096))throw Error('Invalid local SSH key path');
 return [...(x.identityFile?['-i',x.identityFile,'-o','IdentitiesOnly=yes']:[]),'-F','none','-N','-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','UpdateHostKeys=no','-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=2','-o','ConnectTimeout=10','-o','ForwardAgent=no','-o','PermitLocalCommand=no','-o','ProxyCommand=none','-p',String(x.port),'-L','127.0.0.1:'+x.localPort+':127.0.0.1:'+x.remotePort,'-l',x.user,x.host]
}
function makeTunnel({spawnSSH,schedule,cancel,clock=Date.now}){
 let child=null,timer=null,profile=null,generation=0,retries=0,state='Stopped',lastError='',started=0;
 const snapshot=()=>({state,retries,lastError,localURL:profile?'http://127.0.0.1:'+profile.localPort:null,started});
 function stop(){generation++;if(timer!==null)cancel(timer);timer=null;const p=child;child=null;profile=null;if(p)try{p.kill()}catch{}state='Stopped';lastError='';retries=0;return snapshot()}
 function launch(g){if(g!==generation||!profile)return;state='Starting SSH';started=clock();let p;try{p=spawnSSH(sshArgs(profile));child=p}catch{state='SSH unavailable';lastError='Install OpenSSH client or use a manual tunnel.';return}
 let finished=false,stderr='';const finish=()=>{if(finished)return;finished=true;if(g!==generation)return;child=null;lastError=/host key verification failed|remote host identification has changed/i.test(stderr)?'SSH host key verification failed. Verify host identity outside TREX.':/permission denied/i.test(stderr)?'SSH authentication failed. Configure your key or SSH agent.':/address already in use|cannot listen/i.test(stderr)?'Local port occupied; choose another port.':'SSH connection closed. Check network and server.';
 if(/host key|authentication|port occupied/i.test(lastError)||!profile.auto||retries>=5){state='Disconnected';return}retries++;state='Retrying SSH';timer=schedule(()=>{timer=null;launch(g)},Math.min(30000,1000*2**(retries-1)))};
 p.on('spawn',()=>{if(g===generation)state='SSH process active; verify CloudLink health'});p.stderr?.on('data',b=>{stderr=(stderr+String(b)).slice(-1500)});p.on('error',()=>{stderr+=' SSH unavailable';finish()});p.on('close',finish)
 }
 return {start:x=>{sshArgs(x);stop();profile={...x,auto:x.auto===true};launch(++generation);return snapshot()},stop,status:snapshot};
}
function defaultTunnel(){return makeTunnel({spawnSSH:args=>{const exe=process.platform==='win32'?join(process.env.SystemRoot||'C:\\Windows','System32','OpenSSH','ssh.exe'):'/usr/bin/ssh';if(!existsSync(exe))throw Error('OpenSSH unavailable');return spawn(exe,args,{shell:false,windowsHide:true,stdio:['ignore','ignore','pipe']})},schedule:setTimeout,cancel:clearTimeout})}
module.exports={sshArgs,makeTunnel,defaultTunnel};
