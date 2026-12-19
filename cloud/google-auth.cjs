'use strict';
const crypto=require('node:crypto');
const random=()=>crypto.randomBytes(32).toString('base64url');
const challenge=v=>crypto.createHash('sha256').update(v).digest('base64url');
function callbackURL(s){const u=new URL(s);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||u.pathname!=='/oauth/callback'||u.search||u.hash||u.username||u.password)throw Error('Invalid desktop callback');return u.href}
function makeGoogle({clientId,clientSecret,ownerSub,ownerEmail,fetcher=fetch,clock=Date.now}){
 if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId||'')||!clientSecret||!( /^\d{10,40}$/.test(ownerSub||'')||/^[a-z0-9._-]+@gmail\.com$/.test(ownerEmail||'') ))throw Error('Configure Google desktop client and owner Google subject or Gmail address');
 let keys=null,until=0;
 async function json(url,options){const r=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Google authentication unavailable or declined');const t=await r.text();if(t.length>100000)throw Error('Google response too large');return JSON.parse(t)}
 async function verify(jwt,nonce){if(typeof jwt!=='string'||jwt.length>16000)throw Error('Missing Google identity');const parts=jwt.split('.');if(parts.length!==3)throw Error('Invalid Google identity');
 const [h,p,s]=parts;const header=JSON.parse(Buffer.from(h,'base64url')),claims=JSON.parse(Buffer.from(p,'base64url'));
 if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid Google signing algorithm');
 if(!keys||until<clock()||!keys.some(k=>k.kid===header.kid)){keys=(await json('https://www.googleapis.com/oauth2/v3/certs')).keys;until=clock()+300000}
 const jwk=Array.isArray(keys)&&keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256'));
 if(!jwk||!crypto.verify('RSA-SHA256',Buffer.from(h+'.'+p),crypto.createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))throw Error('Invalid Google signature');
 const n=Math.floor(clock()/1000);if(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||claims.aud!==clientId||(claims.azp&&claims.azp!==clientId)||!Number.isInteger(claims.exp)||claims.exp<=n||!Number.isInteger(claims.iat)||claims.iat>n+60||claims.iat<n-600||claims.nonce!==nonce||typeof claims.sub!=='string'||!/^\d{10,40}$/.test(claims.sub)||(ownerSub?claims.sub!==ownerSub:String(claims.email||'').toLowerCase()!==ownerEmail)||claims.email_verified!==true)throw Error('Google identity not authorized for this TREX server');
 return {sub:claims.sub,email:String(claims.email||'').slice(0,254)};
 }
 return {start(redirect){redirect=callbackURL(redirect);const verifier=random(),state=random(),nonce=random();const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');u.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge(verifier),code_challenge_method:'S256',prompt:'select_account'});return {redirect,verifier,state,nonce,url:u.href}},async finish(flow,code){if(typeof code!=='string'||code.length>4096||!code)throw Error('Missing Google authorization code');const data=await json('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,code,code_verifier:flow.verifier,redirect_uri:flow.redirect,grant_type:'authorization_code'})});return verify(data.id_token,flow.nonce)}};
}
module.exports={makeGoogle,callbackURL};
