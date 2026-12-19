'use strict';
// Run on the private server with a root-only env file and a restricted stdin source.
// No keys or credentials are printed.
const fs=require('node:fs'),path=require('node:path'),{vault}=require('./vault.cjs'),{unseal,keyFromHex}=require('./secure-store.cjs');
const env=process.env,dir=path.resolve(env.TREX_DATA_DIR||'/var/lib/trex'),id=env.TREX_SERVER_ID;
if(!/^[A-Za-z0-9_-]{16,80}$/.test(id||''))throw Error('Set server ID');
if(process.argv[2]==='vault-write'){
 if(fs.existsSync(path.join(dir,'server.lock')))throw Error('Stop TREX before changing broker vault');
 const x=JSON.parse(fs.readFileSync(0,'utf8'));
 if(!/^[A-Za-z0-9_-]{8,256}$/.test(x.key||'')||!/^[A-Za-z0-9_-]{8,256}$/.test(x.access||'')||!/^[A-Z0-9]{3,20}$/.test(x.account||''))throw Error('Invalid broker credentials');
 vault(env,dir,id).save({v:1,key:x.key,access:x.access,account:x.account});console.log('Encrypted broker vault updated. Ensure service ownership and permissions.');
}else if(process.argv[2]==='backup-check'){
 const x=unseal(fs.readFileSync(process.argv[3],'utf8'),keyFromHex(env.TREX_BACKUP_KEY),'trex-backup:'+id);if(x.v!==1||x.serverId!==id)throw Error('Backup identity mismatch');console.log('Authenticated backup: '+new Date(x.at).toISOString()+'; workspace revision '+x.account.revision+'; paper '+Boolean(x.paper)+'; live '+Boolean(x.live));
}else if(process.argv[2]==='workspace-restore'){
 if(fs.existsSync(path.join(dir,'server.lock')))throw Error('Stop TREX before restoring workspace');if(process.argv[4]!=='RESTORE_WORKSPACE_ONLY')throw Error('Add RESTORE_WORKSPACE_ONLY after verifying backup');
 const x=unseal(fs.readFileSync(process.argv[3],'utf8'),keyFromHex(env.TREX_BACKUP_KEY),'trex-backup:'+id);
 if(x.v!==1||x.serverId!==id||!x.account||x.account.serverId!==id)throw Error('Backup identity mismatch');
 const db=require('./secure-store.cjs').store(path.join(dir,'account.enc'),keyFromHex(env.TREX_DATA_KEY),'trex-account:'+id),current=db.load();
 if(!current||current.ownerSub!==x.account.ownerSub||!current.ownerSub)throw Error('Owner mismatch or missing account store; manual recovery required');
 const workspace=x.account.workspace===null?null:require('../src/workspace.cjs').validateWorkspace(x.account.workspace);
 db.save({...current,workspace,revision:current.revision+1,devices:[],audit:[{at:Date.now(),action:'offline-workspace-restore',device:'admin'},...current.audit].slice(0,300)});
 console.log('Workspace restored and all account sessions revoked. Live and paper order ledgers were not changed.');
}else throw Error('Use vault-write, backup-check <file>, or workspace-restore <file> RESTORE_WORKSPACE_ONLY');
