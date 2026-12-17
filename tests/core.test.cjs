const {test}=require('node:test'),a=require('node:assert/strict');const {plan,transition,initial}=require('../src/core.cjs');
const i={"symbol":"DEMO","side":"BUY","entry":50,"stop":49.95,"target":50.2,"tick":0.05,"capital":100000,"risk":500,"goal":1000,"cost":0.02};
test('capital, costs and risk constrain target',()=>{const p=plan(i);a.equal(p.qty,1999);a.equal(p.netTarget,35982);a.ok(p.stopLoss<=50000);a.ok(!p.meetsGoal)});
test('short and price scale',()=>{a.equal(plan({...i,side:'SELL',stop:50.05,target:49.8}).qty,1999);a.ok(plan({...i,entry:500,stop:499.5,target:502}).qty>0)});
test('reject invalid prices, costs and direction',()=>{for(const x of [{stop:50.05},{tick:.03},{cost:.2},{entry:NaN},{side:'X'},{entry:0}])a.throws(()=>plan({...i,...x}))});
test('duplicate and modified budget blocked',()=>{const s=transition(initial(),{type:'open',input:i});a.throws(()=>transition(s,{type:'open',input:i}));a.throws(()=>transition(initial(),{type:'open',input:{...i,risk:1000}}))});
test('kill permits exits, blocks new risk',()=>{let s=transition(initial(),{type:'open',input:i});s=transition(s,{type:'kill'});s=transition(s,{type:'tick',price:49.5});a.equal(s.position,null);a.ok(s.halted&&s.realized< -50000);a.throws(()=>transition(s,{type:'open',input:i}))});
test('target and journal, watch dedup',()=>{let s=transition(initial(),{type:'open',input:i});s=transition(s,{type:'tick',price:50.2});a.equal(s.realized,35982);a.equal(s.journal.length,1);s=transition(s,{type:'watch',symbol:'demo'});s=transition(s,{type:'watch',symbol:'DEMO'});a.deepEqual(s.watch,['DEMO'])});
