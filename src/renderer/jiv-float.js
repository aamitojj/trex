'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else factory().mount(root,root.document)})(typeof window==='undefined'?null:window,()=>{
 const margin=12,key='trex.jiv.position.v1',initial={x:0,y:1},clamp=v=>Math.max(0,Math.min(1,v));
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:clamp(p.x),y:clamp(p.y)}:{...initial};
 function limits(view,box){return {x:Math.max(0,view.width-box.width-2*margin),y:Math.max(0,view.height-box.height-2*margin)}}
 function pixels(pos,view,box){const l=limits(view,box),p=valid(pos);return {left:margin+p.x*l.x,top:margin+p.y*l.y}}
 function relative(left,top,view,box){const l=limits(view,box);return {x:l.x?clamp((left-margin)/l.x):0,y:l.y?clamp((top-margin)/l.y):0}}
 function mount(w,d){const $=id=>d.getElementById(id),widget=$('jivFloating'),launcher=$('setupLauncher'),panel=$('setupAssistant'),header=$('jivHeader'),grip=$('jivMove');let pos={...initial},drag=null,lastDrag=0;
  try{pos=valid(JSON.parse(w.localStorage.getItem(key)))}catch{}
  const viewport=()=>({width:w.innerWidth,height:w.innerHeight}),size=()=>({width:widget.offsetWidth,height:widget.offsetHeight});
  function store(){try{w.localStorage.setItem(key,JSON.stringify(pos))}catch{}}
  function place(){const p=pixels(pos,viewport(),size());widget.style.left=Math.round(p.left)+'px';widget.style.top=Math.round(p.top)+'px';widget.style.bottom='auto';widget.style.right='auto'}
  function updateOpen(){const opened=!panel.hidden;widget.dataset.open=String(opened);place();if(!opened){$('jivOptionsPanel').hidden=true;$('jivMore').setAttribute('aria-expanded','false')}}
  const close=$('setupAssistantClose').onclick;$('setupAssistantClose').onclick=()=>{close();launcher.focus()};
  const obs=new w.MutationObserver(updateOpen);obs.observe(panel,{attributes:true,attributeFilter:['hidden']});
  function start(e){if(e.button!==0||drag||e.currentTarget===header&&e.target.closest('button')&&e.target.closest('button')!==grip)return;const r=widget.getBoundingClientRect();drag={id:e.pointerId,target:e.currentTarget,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}
  function move(e){if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;drag.moved=true;widget.classList.add('jiv-dragging');pos=relative(drag.left+dx,drag.top+dy,viewport(),size());place();e.preventDefault()}
  function end(e){if(!drag||e.pointerId!==drag.id)return;if(drag.moved){lastDrag=Date.now();store()}widget.classList.remove('jiv-dragging');drag=null}
  for(const el of [launcher,header]){el.addEventListener('pointerdown',start);el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end)}
  launcher.addEventListener('click',e=>{if(e.detail!==0&&Date.now()-lastDrag<350){e.preventDefault();e.stopImmediatePropagation()}},true);
  function keyMove(e){const offsets={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};const v=offsets[e.key];if(!v)return;e.preventDefault();const p=pixels(pos,viewport(),size()),step=e.shiftKey?60:20;pos=relative(p.left+v[0]*step,p.top+v[1]*step,viewport(),size());place();store()}
  launcher.addEventListener('keydown',keyMove);grip.addEventListener('keydown',keyMove);
  $('jivResetPosition').onclick=()=>{pos={...initial};place();store()};
  w.addEventListener('resize',place);updateOpen();
  if(w.ResizeObserver)new w.ResizeObserver(place).observe(widget);
  d.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&panel.contains(d.activeElement)){if(!$('jivOptionsPanel').hidden){$('jivMore').click();$('jivMore').focus()}else{$('setupAssistantClose').click();launcher.focus()}}});
  return {position:()=>({...pos}),place};
 }
 return {pixels,relative,valid,mount,initial};
});
