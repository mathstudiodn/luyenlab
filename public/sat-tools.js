let desmosLoader, calculator, calculatorAttempt;
function loadDesmos(){
  if(window.Desmos?.GraphingCalculator)return Promise.resolve(window.Desmos);
  if(!desmosLoader)desmosLoader=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://www.desmos.com/api/v1.12/calculator.js?apiKey=d8267f774a1e403386c5f60d952f47b4';
    script.onload=()=>window.Desmos?.GraphingCalculator?resolve(window.Desmos):reject(new Error());
    script.onerror=reject;document.head.append(script);
  }).catch(error=>{desmosLoader=null;throw error;});
  return desmosLoader;
}
function syncSatTools(){
  const tools=document.querySelector('#sat-tools'),pane=document.querySelector('#sat-calculator');
  const active=page==='exam'&&run?.track==='sat',attempt=active?run.attemptId:null;
  if(!active||calculatorAttempt!==attempt){
    calculator?.destroy();calculator=null;pane.hidden=true;
    document.body.classList.remove('calculator-open');
    tools.querySelector('[data-calc-toggle]').setAttribute('aria-expanded','false');
  }
  calculatorAttempt=attempt;tools.hidden=!active;
}
async function toggleCalculator(){
  const pane=document.querySelector('#sat-calculator');
  if(page!=='exam'||run?.track!=='sat')return;
  const attempt=run.attemptId;
  pane.hidden=!pane.hidden;
  document.body.classList.toggle('calculator-open',!pane.hidden);
  document.querySelector('[data-calc-toggle]').setAttribute('aria-expanded',String(!pane.hidden));
  if(pane.hidden)return;
  const status=pane.querySelector('[role=status]');
  status.textContent=calculator?'':'Loading calculator…';
  try{
    const api=await loadDesmos();
    if(pane.hidden||page!=='exam'||run?.attemptId!==attempt)return;
    calculator??=api.GraphingCalculator(pane.querySelector('.desmos-host'));
    calculator.resize();status.textContent='';
  }catch{status.textContent='Could not load Desmos. Check your connection, then close and reopen the calculator.';}
}
function satReference(){
  if(page!=='exam'||run?.track!=='sat')return;
  const sheet=document.querySelector('#sat-sheet');if(!sheet.open)sheet.showModal();
}
document.addEventListener('click',event=>{
  if(event.target.closest('[data-calc-toggle],[data-calc-close]'))void toggleCalculator();
  if(event.target.closest('[data-sheet]'))satReference();
});
