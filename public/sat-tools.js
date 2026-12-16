// The external calculator never runs in the authenticated TMath document.
// It is lazy-loaded in a dedicated static sandbox and kept for the same attempt.
let calculatorFrame=null,calculatorAttempt=null,calculatorTimer=null;
function calcElements(){const pane=document.querySelector('#sat-calculator');return {pane,host:pane.querySelector('.desmos-host'),status:pane.querySelector('[role=status]'),retry:pane.querySelector('[data-calc-retry]'),fallback:pane.querySelector('[data-calc-fallback]')};}
function calcStatus(state){
  const {status,retry,fallback}=calcElements();
  status.textContent=state==='ready'?'':state==='loading'?'Loading calculator…':'Could not load Desmos. Retry, or open the official calculator.';
  retry.hidden=state!=='error';fallback.hidden=state!=='error';
  if(state!=='loading')clearTimeout(calculatorTimer);
}
function discardCalculator(){
  clearTimeout(calculatorTimer);calculatorFrame?.remove();calculatorFrame=null;
}
function mountCalculator(){
  discardCalculator();calcStatus('loading');
  const {host}=calcElements(),frame=document.createElement('iframe');
  frame.title='Desmos graphing calculator';frame.setAttribute('sandbox','allow-scripts');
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
function satReference(){
  if(page!=='exam'||run?.track!=='sat')return;
  const sheet=document.querySelector('#sat-sheet');
  const image=sheet.querySelector('img[data-src]');
  if(image&&!image.hasAttribute('src'))image.src=image.dataset.src;
  if(!sheet.open)sheet.showModal();
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-calc-toggle],[data-calc-close]'))toggleCalculator();
  if(event.target.closest('[data-calc-retry]')&&page==='exam'&&run?.track==='sat')mountCalculator();
  if(event.target.closest('[data-sheet]'))satReference();
});
