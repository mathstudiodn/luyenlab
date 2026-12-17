// Runs only inside a sandbox with an opaque origin; no TMath authentication,
// question data, localStorage, or same-origin privileges are passed here.
(() => {
  const status = document.querySelector('#status');
  let finished=false, timer;
  const report = state => parent.postMessage({type:'tmath-calculator-v83',state}, '*');
  function fail(){
    if(finished)return;
    finished=true;clearTimeout(timer);
    status.hidden=false;status.textContent='Không thể mở Desmos. Hãy thử lại trong bảng máy tính.';
    report('error');
  }
  const script=document.createElement('script');
  script.src='https://www.desmos.com/api/v1.12/calculator.js?apiKey=d8267f774a1e403386c5f60d952f47b4';
  script.onerror=fail;
  script.onload=()=>{
    if(finished)return;
    try{
      if(!window.Desmos?.GraphingCalculator)throw Error('Missing Desmos API');
      const calculator=window.Desmos.GraphingCalculator(document.querySelector('#calculator'),{language:'vi'});
      // Observe actual panel size changes, including hide/show and device rotation.
      new ResizeObserver(()=>calculator.resize()).observe(document.querySelector('#calculator'));
      finished=true;clearTimeout(timer);status.hidden=true;report('ready');
    }catch{fail();}
  };
  timer=setTimeout(fail,18000);
  document.head.append(script);
})();
