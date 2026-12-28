// Motion Mini uses native Web Animations. Visibility and navigation remain synchronous.
import {animate} from 'motion/mini';

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const running=new Map();
const enabled=()=>!reduced.matches&&document.body.dataset.page!=='exam'&&typeof Element.prototype.animate==='function';
function stopAll(){
 for(const cancel of [...running.values()])cancel();
}
reduced.addEventListener('change',stopAll);
function play(el,frames,duration=.18,delay=0){
 if(!enabled()||!el.isConnected)return;
 running.get(el)?.();
 const prior=Object.keys(frames).map(key=>[key,el.style[key]]);
 const animation=animate(el,frames,{duration,ease:'easeOut',delay});
 function clear(){
  if(running.get(el)!==clear)return;
  running.delete(el);
  animation.cancel();
  for(const [key,value] of prior)el.style[key]=value;
 }
 running.set(el,clear);
 animation.then(clear,clear);
}
const enter=(el,from,duration,delay)=>play(el,{opacity:[.55,1],transform:[from,'none']},duration,delay);
const items='.podium .place,.award:not([data-tier="Chưa đạt"]),progress,.bank-toast,.bank-full';
function show(el){
 if(el.matches('.podium .place'))enter(el,'translateY(14px)',.22,[.04,0,.08][Array.from(el.parentElement.children).indexOf(el)]);
 else if(el.matches('.award'))enter(el,'scale(.82)');
 else if(el.matches('progress'))play(el,{clipPath:['inset(0 100% 0 0)','inset(0 0% 0 0)']},.24);
 else if(el.matches('dialog.bank-drawer'))enter(el,'translateX(100%)',.22);
 else if(el.matches('dialog'))enter(el,'scale(.96)');
 else if(el.matches('.bank-toast'))play(el,{opacity:[0,1],transform:['translate(-50%,-8px)','translate(-50%,0)']});
 else if(el.matches('.record-body')){
  running.get(el.closest('.record-card'))?.();
  el.dataset.openHeight=String(el.offsetHeight);
  play(el,{height:['0px',el.offsetHeight+'px'],opacity:[0,1]},.2);
 }
 else enter(el,'translateY(5px)');
}
new MutationObserver(changes=>{
 if(!enabled()){if(running.size)stopAll();return;}
 const targets=new Set();
 for(const c of changes){
  const el=c.target;
  if(c.type==='attributes'){
   if(el.matches('.record-body[hidden]')&&c.attributeName==='hidden'){
    const card=el.closest('.record-card');
    if(card&&el.dataset.openHeight)play(card,{height:[(card.offsetHeight+Number(el.dataset.openHeight))+'px',card.offsetHeight+'px']});
   }
   if(el.matches('dialog[open],[data-view]:not([hidden]),.record-body:not([hidden]),[data-format]:not([hidden])'))targets.add(el);
   continue;
  }
  if(el.id==='ws-student-output'&&el.childElementCount)targets.add(el);
  for(const node of c.addedNodes){
   if(node.nodeType!==1||node.closest('mjx-container'))continue;
   if(el.id==='app'&&node.matches('.panel,.routes,.practice-picker'))targets.add(node);
   if(node.matches(items))targets.add(node);
   if(node.childElementCount)for(const child of node.querySelectorAll(items)){
    targets.add(child);
    if(targets.size>=20)break;
   }
   if(targets.size>=20)break;
  }
 }
 for(const el of targets)if(!el.closest('[hidden]')&&el.isConnected)show(el);
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','data-page']});
document.addEventListener('pointerdown',event=>{
 const button=event.target.closest('button:not(:disabled,.brand,.record-open)');
 if(button&&event.button===0)play(button,{transform:['scale(1)','scale(.965)','scale(1)']},.15);
});
