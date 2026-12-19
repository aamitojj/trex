'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net'),{spawn}=require('node:child_process');
const {sshArgs}=require('./ssh-tunnel.cjs');
const random=()=>crypto.randomBytes(32).toString('hex');
const FILES=Object.freeze(['package.json','cloud/server.cjs','cloud/account.cjs','cloud/admin.cjs','cloud/backup.cjs','cloud/google-auth.cjs','cloud/live-adapter.cjs','cloud/secure-store.cjs','cloud/vault.cjs','cloud/trex-cloud.service','src/core.cjs','src/execution.cjs','src/cloud-core.cjs','src/live-core.cjs','src/workspace.cjs']);
function normalizeSSH(x){const p={host:String(x?.host||'').trim(),user:String(x?.user||'').trim(),port:Number(x?.port??22),localPort:Number(x?.localPort??18787),remotePort:8787,auto:true};if(x?.identityFile)p.identityFile=x.identityFile;sshArgs(p);return p}
function parseOAuth(x){const v=x?.installed;if(!v||x.web||! /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(v.client_id||'')||! /^[A-Za-z0-9_-]{8,250}$/.test(v.client_secret||''))throw Error('Choose the Google OAuth Desktop app JSON, not a Web application or service account key');return {clientId:v.client_id,clientSecret:v.client_secret}}
function ownerEmail(x){const s=String(x||'').trim().toLowerCase();if(!/^[a-z0-9._-]+@gmail\.com$/.test(s)||s.length>254)throw Error('Enter the Gmail account you added to Google test users');return s}
function expectedIP(x){const s=String(x||'').trim();if(net.isIP(s)!==4)throw Error('Enter the reserved public IPv4 assigned to your server');const n=s.split('.').map(Number);if(n[0]===0||n[0]===10||n[0]===127||n[0]>=224||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&n[1]===168||n[0]===100&&n[1]>=64&&n[1]<=127)throw Error('Use the public IPv4, not a private/local address');return s}
function newPlan({ssh,oauth,email,ip}){const p=normalizeSSH(ssh);const account=ownerEmail(email),expected=expectedIP(ip);if(!oauth||! /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(oauth.clientId)||! /^[A-Za-z0-9_-]{8,250}$/.test(oauth.clientSecret))throw Error('Import Google OAuth desktop credentials first');
 const id=crypto.randomBytes(16).toString('hex'),recovery=random(),cloud=random(),data=random(),backup=random(),vault=random(),live=random();
 const env={TREX_ACCOUNT_ENABLE:'YES',TREX_SERVER_ID:id,TREX_CLOUD_TOKEN:cloud,TREX_ROLE:'primary',TREX_PORT:'8787',TREX_DATA_DIR:'/var/lib/trex',TREX_EXPECTED_IP:expected,TREX_GOOGLE_CLIENT_ID:oauth.clientId,TREX_GOOGLE_CLIENT_SECRET:oauth.clientSecret,TREX_GOOGLE_OWNER_EMAIL:account,TREX_DEVICE_RECOVERY:recovery,TREX_DATA_KEY:data,TREX_BACKUP_DIR:'/var/lib/trex-backups',TREX_BACKUP_KEY:backup,TREX_VAULT_KEY:vault,TREX_LIVE_TOKEN:live,TREX_LIVE_ENABLE:'NO'};
 return {ssh:p,id,recovery,env,expected,email:account}
}
const preflightScript=`set -eu
printf 'TREX_OS:'
if test -r /etc/os-release; then . /etc/os-release; printf '%s\\n' "\${ID:-unknown}"; else printf 'unknown\\n'; fi
printf 'TREX_ARCH:'; uname -m
printf 'TREX_NODE:'; if test -x /usr/bin/node; then /usr/bin/node -p 'process.versions.node'; else printf 'missing\\n'; fi
printf 'TREX_SYSTEMD:'; if command -v systemctl >/dev/null && test -d /run/systemd/system; then printf 'yes\\n'; else printf 'no\\n'; fi
printf 'TREX_SUDO:'; if test "$(id -u)" = 0 || sudo -n true 2>/dev/null; then printf 'yes\\n'; else printf 'no\\n'; fi
printf 'TREX_EXISTING:'
if test -e /opt/trex || test -e /etc/trex || test -e /var/lib/trex || test -e /var/lib/trex-backups || test -e /etc/systemd/system/trex-cloud.service || getent passwd trex >/dev/null 2>&1 || getent group trex >/dev/null 2>&1; then printf 'yes\\n'; else printf 'no\\n'; fi
printf 'TREX_EGRESS:'
if test -x /usr/bin/node; then /usr/bin/node -e 'const h=require("https"),n=require("net");let done=false;function end(v){if(done)return;done=true;process.stdout.write(v+"\\n",()=>process.exit(0))}const r=h.get({hostname:"api.ipify.org",path:"/",family:4,timeout:5000},s=>{let x="";s.on("data",c=>{x+=c;if(x.length>128)end("unverified")});s.on("end",()=>end(s.statusCode===200&&n.isIP(x.trim())===4?x.trim():"unverified"));s.on("error",()=>end("unverified"))});r.on("error",()=>end("unverified"));r.on("timeout",()=>{r.destroy();end("unverified")})' || printf 'unverified\\n'; else printf 'unverified\\n'; fi
printf 'TREX_PREFLIGHT_OK\\n'
`;
function parsePreflight(out){const o={};for(const line of String(out).split(/\r?\n/)){const m=/^TREX_(OS|ARCH|NODE|SYSTEMD|SUDO|EXISTING|EGRESS):([A-Za-z0-9._-]{1,40})$/.exec(line);if(m)o[m[1].toLowerCase()]=m[2]}if(!/^TREX_PREFLIGHT_OK$/m.test(out)||Object.keys(o).length!==7)throw Error('Unexpected server preflight response; no changes made');const problems=[];if(!['ubuntu','debian'].includes(o.os))problems.push('Use Ubuntu or Debian');if(!['x86_64','aarch64','arm64'].includes(o.arch))problems.push('Use AMD64 or ARM64');if(!/^24\./.test(o.node))problems.push('Install supported Node.js 24 at /usr/bin/node');if(o.systemd!=='yes')problems.push('Systemd is required');if(o.sudo!=='yes')problems.push('Use an authorized SSH account with non-interactive sudo');if(o.existing!=='no')problems.push('Existing TREX files/account detected; connect instead of overwriting');return {...o,problems,ready:!problems.length}}
function sshExecutable(){return process.platform==='win32'?path.join(process.env.SystemRoot||'C:\\Windows','System32','OpenSSH','ssh.exe'):'/usr/bin/ssh'}
function adminArgs(p,privileged){p=normalizeSSH(p);const a=[...(p.identityFile?['-i',p.identityFile,'-o','IdentitiesOnly=yes']:[]),'-F','none','-T','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','UpdateHostKeys=no','-o','ConnectTimeout=10','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=2','-o','ForwardAgent=no','-o','ClearAllForwardings=yes','-o','PermitLocalCommand=no','-o','ProxyCommand=none','-p',String(p.port),'-l',p.user,p.host];a.push(privileged?(p.user==='root'?'/bin/bash -s':'sudo -n /bin/bash -s'):'/bin/sh -s');return a}
function runSSH(profile,script,{privileged=false,timeout=30000,progress=()=>{},spawnImpl=spawn}={}){
 return new Promise((resolve,reject)=>{const exe=sshExecutable();if(spawnImpl===spawn&&!fs.existsSync(exe))return reject(Error('OpenSSH client not installed; enable the Windows OpenSSH Client optional feature'));
 let p,done=false,out='',err='',timer;const finish=(e,v)=>{if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve(v)};
 try{p=spawnImpl(exe,adminArgs(profile,privileged),{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']})}catch{return finish(Error('Could not start OpenSSH'))}
 timer=setTimeout(()=>{try{p.kill()}catch{}finish(Error(privileged?'Install interrupted; server state may be partial. Do not retry automatically. Inspect server.':'SSH preflight timed out'))},timeout);
 p.stdout.on('data',b=>{out+=String(b);if(out.length>25000){p.kill();finish(Error('Unexpected SSH output; operation stopped'))}for(const m of String(b).matchAll(/TREX_STEP:(STAGED|CONFIGURED|STARTED|HEALTHY)/g))progress(m[1])});
 p.stderr.on('data',b=>{err=(err+String(b)).slice(-4000)});
 p.stdin.on('error',()=>{});p.on('error',()=>finish(Error('OpenSSH could not launch')));p.on('close',code=>{if(code===0)return finish(null,out);const msg=/host key verification failed|remote host identification has changed/i.test(err)?'SSH host key not trusted. Verify the server fingerprint and enroll it outside TREX.':/permission denied/i.test(err)?'SSH key authentication failed. Load your authorized key in the SSH agent.':/sudo.*password|sudo.*not allowed/i.test(err)?'Authorized non-interactive sudo required.':privileged?'Install not confirmed. Inspect server state before retrying; existing data was not overwritten.':'SSH connection/preflight failed; check server and network';finish(Error(msg))});p.stdin.end(script,'utf8')
 })
}
function makeInstallScript(plan,root){
 // Only packaged, known paths are transferred; all variable values are base64 on stdin.
 const b64=x=>Buffer.from(x).toString('base64'),literal=x=>"'"+x+"'";
 const files=FILES.map(f=>{const data=fs.readFileSync(path.join(root,f));if(data.length>250000)throw Error('Unexpected packaged file size');return {f,data:b64(data)}});
 const env=Object.entries(plan.env).map(([k,v])=>{if(!/^TREX_[A-Z0-9_]+$/.test(k)||! /^[A-Za-z0-9_@.:/-]+$/.test(v))throw Error('Unsafe environment value');return k+'='+v}).join('\n')+'\n';
 return `set -eu
umask 077
test "$(id -u)" = 0
test -x /usr/bin/node
test "$(/usr/bin/node -p 'process.versions.node.split(".")[0]')" = 24
test -d /run/systemd/system
. /etc/os-release
case "$ID" in ubuntu|debian) ;; *) exit 41;; esac
mkdir /run/trex-setup.lock
stage=''
trap 'if test -n "$stage"; then rm -rf -- "$stage"; fi; rmdir /run/trex-setup.lock' EXIT
for p in /opt/trex /etc/trex /var/lib/trex /var/lib/trex-backups /etc/systemd/system/trex-cloud.service; do test ! -e "$p" && test ! -L "$p"; done
test "$(systemctl show -p LoadState --value trex-cloud.service)" = not-found
if getent passwd trex >/dev/null || getent group trex >/dev/null; then exit 42; fi
/usr/bin/node -e 'const s=require("net").createServer();s.on("error",()=>process.exit(1));s.listen(8787,"127.0.0.1",()=>s.close())'
stage=$(mktemp -d /opt/.trex-setup.XXXXXXXX)
mkdir "$stage/cloud" "$stage/src"
`+files.map(({f,data})=>'printf %s '+literal(data)+' | base64 -d > "$stage/'+f+'"').join('\n')+`
printf %s `+literal(b64(env))+` | base64 -d > "$stage/cloud.env"
for p in "$stage"/cloud/*.cjs "$stage"/src/*.cjs; do /usr/bin/node --check "$p" >/dev/null; done
printf 'TREX_STEP:STAGED\\n'
useradd --system --user-group --no-create-home --home-dir /var/lib/trex --shell /usr/sbin/nologin trex
install -d -m 0755 /opt/trex /opt/trex/cloud /opt/trex/src
`+files.map(({f})=>'install -m 0644 "$stage/'+f+'" "/opt/trex/'+f+'"').join('\n')+`
install -d -m 0700 /etc/trex
install -m 0600 "$stage/cloud.env" /etc/trex/cloud.env
install -d -m 0700 -o trex -g trex /var/lib/trex /var/lib/trex-backups
install -m 0644 "$stage/cloud/trex-cloud.service" /etc/systemd/system/trex-cloud.service
systemctl daemon-reload
printf 'TREX_STEP:CONFIGURED\\n'
systemctl enable --now trex-cloud.service
printf 'TREX_STEP:STARTED\\n'
if ! /usr/bin/node -e '(async()=>{for(let i=0;i<20;i++){try{const r=await fetch("http://127.0.0.1:8787/v2/setup/info",{signal:AbortSignal.timeout(1500)});const j=await r.json();if(r.ok&&j.data?.serverId==="'`+plan.id+`'"&&j.data?.identity===true)process.exit(0)}catch{}await new Promise(r=>setTimeout(r,500))}process.exit(1)})()'; then
 systemctl stop trex-cloud.service || true
 systemctl disable trex-cloud.service || true
 exit 43
fi
printf 'TREX_STEP:HEALTHY\\nTREX_INSTALL_OK:\\n'
`
}
module.exports={FILES,normalizeSSH,parseOAuth,ownerEmail,expectedIP,newPlan,preflightScript,parsePreflight,sshExecutable,adminArgs,runSSH,makeInstallScript};
