// The external calculator never runs in the authenticated TMath document.
// It is lazy-loaded in a dedicated static sandbox and kept for the same attempt.
let calculatorFrame=null,calculatorAttempt=null,calculatorTimer=null;
function calcElements(){const pane=document.querySelector('#sat-calculator');return {pane,host:pane.querySelector('.desmos-host'),status:pane.querySelector('[role=status]'),retry:pane.querySelector('[data-calc-retry]'),fallback:pane.querySelector('[data-calc-fallback]')};}
function calcStatus(state){
  const {status,retry,fallback}=calcElements();
  status.textContent=state==='ready'?'':state==='loading'?'Đang tải máy tính…':'Không tải được Desmos. Em hãy thử lại hoặc mở máy tính Desmos.';
  retry.hidden=state!=='error';fallback.hidden=state!=='error';
  if(state!=='loading')clearTimeout(calculatorTimer);
}
function discardCalculator(){
  clearTimeout(calculatorTimer);calculatorFrame?.remove();calculatorFrame=null;
}
function mountCalculator(){
  discardCalculator();calcStatus('loading');
  const {host}=calcElements(),frame=document.createElement('iframe');
  frame.title='Máy tính đồ thị Desmos';frame.setAttribute('sandbox','allow-scripts');
  frame.referrerPolicy='strict-origin-when-cross-origin';frame.src='/calculator/';frame.className='calculator-frame';
  calculatorFrame=frame;host.replaceChildren(frame);
  calculatorTimer=setTimeout(()=>{if(calculatorFrame===frame)calcStatus('error');},22000);
}
window.addEventListener('message',event=>{
  if(!calculatorFrame||event.source!==calculatorFrame.contentWindow||event.origin!=='null'||event.data?.type!=='tmath-calculator-v83')return;
  if(['ready','error'].includes(event.data.state))calcStatus(event.data.state);
});
function syncSatTools(){
  const tools=document.querySelector('#sat-tools'),pane=document.querySelector('#sat-calculator');
  const active=page==='exam'&&run?.track==='sat',attempt=active?run.attemptId:null;
  if(!active||calculatorAttempt!==attempt){
    discardCalculator();pane.hidden=true;document.body.classList.remove('calculator-open');
    tools.querySelector('[data-calc-toggle]').setAttribute('aria-expanded','false');
  }
  calculatorAttempt=attempt;tools.hidden=!active;
}
function toggleCalculator(){
  if(page!=='exam'||run?.track!=='sat')return;
  const {pane}=calcElements();
  pane.hidden=!pane.hidden;
  document.body.classList.toggle('calculator-open',!pane.hidden);
  document.querySelector('[data-calc-toggle]').setAttribute('aria-expanded',String(!pane.hidden));
  if(!pane.hidden&&!calculatorFrame)mountCalculator();
}
// Coordinates are in the original 2048 × 1178 reference sheet.
const sheetFigures=[
 ['Hình tròn',81,173,186,182,'A=\\pi r^2','C=2\\pi r'],
 ['Hình chữ nhật',390,165,310,173,'A=\\ell w'],
 ['Tam giác',735,186,301,174,'A=\\tfrac12 bh'],
 ['Tam giác vuông',1086,166,292,174,'c^2=a^2+b^2'],
 ['Tam giác vuông 30° – 60°',1460,206,296,160,'x:x\\sqrt3:2x'],
 ['Tam giác vuông cân',1888,207,154,157,'s:s:s\\sqrt2'],
 ['Hình hộp chữ nhật',22,602,388,208,'V=\\ell wh'],
 ['Hình trụ',478,568,275,249,'V=\\pi r^2h'],
 ['Hình cầu',912,578,232,231,'V=\\tfrac43\\pi r^3'],
 ['Hình nón',1290,592,245,234,'V=\\tfrac13\\pi r^2h'],
 ['Hình chóp đáy chữ nhật',1668,602,356,215,'V=\\tfrac13\\ell wh']
];
function satReference(){
 if(page!=='exam'||run?.track!=='sat')return;
 const sheet=document.querySelector('#sat-sheet'),host=sheet.querySelector('.sheet-scroll');
 const source=host.querySelector('img[data-src]')?.dataset.src;
 if(source){
  host.innerHTML='<div class="formula-grid"></div><ul><li>Một vòng tròn có số đo '+math('360^\\circ')+'.</li><li>Một vòng tròn có số đo '+math('2\\pi')+' radian.</li><li>Tổng ba góc trong một tam giác bằng '+math('180^\\circ')+'.</li></ul>';
  for(const [name,x,y,w,h,...formulas] of sheetFigures){
   const figure=document.createElement('figure');
   figure.innerHTML='<strong>'+name+'</strong><div><span><img alt="'+name+'"></span></div><figcaption>'+formulas.map(math).join('<br>')+'</figcaption>';
   const img=figure.querySelector('img'),frame=img.parentElement;
   frame.style.aspectRatio=w+'/'+h;
   frame.style.width='min(100%, '+(124*w/h)+'px)';
   img.style.width=(2048/w*100)+'%';
   img.style.left=(-100*x/w)+'%';
   img.style.top=(-100*y/h)+'%';
   img.src=source;
   host.firstElementChild.append(figure);
  }
 }
 if(!sheet.open)sheet.showModal();
 loadMathForPage();
 const render=()=>window.MathJax?.startup?.promise?.then(()=>window.MathJax.typesetPromise([host])).catch(()=>{});
 const engine=document.querySelector('#math-engine');
 if(window.MathJax?.startup?.promise)render();
 else engine?.addEventListener('load',render,{once:true});
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-calc-toggle],[data-calc-close]'))toggleCalculator();
  if(event.target.closest('[data-calc-retry]')&&page==='exam'&&run?.track==='sat')mountCalculator();
  if(event.target.closest('[data-sheet]'))satReference();
});
