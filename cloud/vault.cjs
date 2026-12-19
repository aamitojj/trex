'use strict';
const path=require('node:path'),{keyFromHex,store}=require('./secure-store.cjs');
function vault(env,dir,publicId){return store(path.join(dir,'broker-vault.enc'),keyFromHex(env.TREX_VAULT_KEY),'trex-broker:'+publicId)}
function readBroker(env,c){if(!env.TREX_VAULT_KEY)return {key:env.TREX_KITE_KEY,access:env.TREX_KITE_ACCESS,account:env.TREX_KITE_ACCOUNT};const v=vault(env,c.dir,c.id).load();if(!v||v.v!==1)throw Error('Encrypted broker vault missing');return v}
module.exports={vault,readBroker};
