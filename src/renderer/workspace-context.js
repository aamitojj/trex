'use strict';
(()=>{const $=id=>document.getElementById(id),api=window.trex;let snapshot=null,busy=false,chartKey='',tail=Promise.resolve();const listeners=new Set(),valid=x=>/^(NSE|BSE):[A-Z0-9][A-Z0-9&.-]{0,29}$/.test(x);
function normalize(x){x=String(x||'').trim().toUpperCase();if(!x.includes(':'))x='NSE:'+x;return valid(x)?x:null}
function paint(s){snapshot=s;$('hubSelected').textContent=s.focus.symbol||'No shared stock';$('hubHealth').textContent=(s.broker.connected?'Kite connected':'Kite offline')+' · '+(s.account.approved?'Account approved':'Account not approved')+' · '+(s.cloud.connected?'CloudLink verified snapshot':'CloudLink unverified')+' · '+(s.archive.busy?'Collecting charts':'Archive '+(s.archive.phase||'idle'));$('hubAi').textContent=s.ai.models.length?s.ai.models.length+' configured model(s)':'Local assistant';for(const id of ['hubToPlanner','hubToQuote','hubToJiv'])$(id).disabled=!s.focus.symbol;for(const f of listeners){try{f(s)}catch{}}}
function enqueue(fn){const next=tail.catch(()=>{}).then(fn);tail=next;return next}
async function request(method,arg){const r=await api[method](arg);if(!r.ok)throw Error(r.error);paint(r.data);return r.data}
function update(input){return enqueue(()=>request('hubFocus',input))}
function select(x,section){const symbol=normalize(x);if(!symbol)return Promise.reject(Error('Enter a valid NSE or BSE equity symbol'));return update({symbol,section})}
async function refresh(){if(busy)return;busy=true;try{const chart=window.trexStudyContext?.(),key=JSON.stringify(chart);await enqueue(async()=>{if(chart&&key!==chartKey){await request('hubFocus',{chart});chartKey=key}else await request('hub')})}catch(e){$('hubHealth').textContent='Workspace unavailable: '+e.message}finally{busy=false}}
function open(id){const el=$(id);if(el){location.hash=id;el.scrollIntoView({behavior:'smooth'})}}
function apply(target){const s=snapshot?.focus.symbol;if(!s)return;const id=target==='planner'?'symbol':target==='connect'?'kiteSymbol':'jivSymbol';$(id).value=target==='planner'?s.split(':')[1]:s;$(id).dispatchEvent(new Event('input',{bubbles:true}));if(target==='planner')$('planForm').dispatchEvent(new Event('input',{bubbles:true}));if(target==='jiv'){if($('setupAssistant').hidden)$('setupLauncher').click();$('jivTradeTab').click()}else open(target)}
const error=e=>{$('hubHealth').textContent=e.message};
$('hubSet').onclick=()=>select($('hubSymbol').value).catch(error);$('hubToPlanner').onclick=()=>apply('planner');$('hubToQuote').onclick=()=>apply('connect');$('hubToJiv').onclick=()=>apply('jiv');
for(const [id,section] of [['symbol','planner'],['kiteSymbol','connect'],['jivSymbol','learn']])$(id).addEventListener('change',()=>{if($(id).value.trim())select($(id).value,section).catch(error)});
window.addEventListener('hashchange',()=>update({section:location.hash.slice(1)}).catch(error));
window.TrexHub=Object.freeze({refresh,select,apply,open,snapshot:()=>snapshot,subscribe:f=>{listeners.add(f);if(snapshot)f(snapshot);return()=>listeners.delete(f)}});
refresh();setInterval(refresh,3000);
})();
