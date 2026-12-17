const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/mobile-exam.js', 'utf8');
function setup({mobile = true, page = 'home', height = 640, top = 0, viewport = true} = {}) {
  const classes = new Set(), properties = new Map(), events = {}, vvEvents = {}, mqEvents = {};
  const root = {
    classList: {
      add: key => classes.add(key),
      remove: (...keys) => keys.forEach(key => classes.delete(key)),
      toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
    },
    style: {
      getPropertyValue: key => properties.get(key) || '',
      setProperty: (key, value) => properties.set(key, value),
      removeProperty: key => properties.delete(key)
    }
  };
  const body = {dataset:{page}, scrollTop: 0};
  const visualViewport = {height, pageTop:top, offsetTop:top, scale:1, addEventListener:(name, cb)=>vvEvents[name]=cb};
  const mq = {matches:mobile, addEventListener:(name, cb)=>mqEvents[name]=cb};
  let callback, observer, scrolls = 0, seq = 0;
  const window = {
    visualViewport:viewport?visualViewport:undefined, innerHeight:height, scrollY:0,
    matchMedia:query=>{assert.match(query,/pointer: coarse/); assert.match(query,/max-width: 600px/); return mq;},
    addEventListener:(name, cb)=>events[name]=cb,
    requestAnimationFrame: cb => {callback=cb;return ++seq;},
    scrollTo:(x,y)=>{assert.deepEqual([x,y],[0,0]);scrolls++;}
  };
  vm.runInNewContext(source, {window, document:{documentElement:root,body}, MutationObserver:class{
    constructor(cb){observer=cb;} observe(target, opts){assert.equal(target,body);assert.equal(opts.attributeFilter[0],'data-page');}
  }});
  const flush=()=>{if(callback){const cb=callback;callback=null;cb();}};
  flush();
  return {classes, properties, body, visualViewport, window, mq, scrolls:()=>scrolls, flush,
    page: p=>{body.dataset.page=p;observer();flush();},
    resize:(h,t=0)=>{visualViewport.height=h;visualViewport.pageTop=t;vvEvents.resize();flush();},
    event:n=>{events[n]();flush();},
    media: m=>{mq.matches=m;mqEvents.change();flush();},
    scroll:()=>{vvEvents.scroll();flush();}
  };
}
const desktop=setup({mobile:false,page:'exam'});
assert.equal(desktop.classes.size,0);assert.equal(desktop.properties.size,0);assert.equal(desktop.scrolls(),0);
const mobile=setup();
assert.equal(mobile.classes.size,0);
mobile.page('exam');
assert.ok(mobile.classes.has('tmath-mobile-exam'));assert.equal(mobile.scrolls(),1);
assert.equal(mobile.properties.get('--tmath-exam-visible-height'),'640px');
mobile.resize(520,73.8);
assert.equal(mobile.properties.get('--tmath-exam-visible-height'),'520px');
assert.equal(mobile.properties.get('--tmath-exam-visible-top'),'73px');
assert.equal(mobile.scrolls(),1); // no answer/resize scroll reset
mobile.resize(217,40);assert.ok(mobile.classes.has('tmath-mobile-exam-short'));
mobile.body.scrollTop=95;
mobile.resize(640);assert.equal(mobile.classes.has('tmath-mobile-exam-short'),false);assert.equal(mobile.body.scrollTop,0);
mobile.visualViewport.scale=2;mobile.scroll();assert.equal(mobile.properties.size,0);
mobile.visualViewport.scale=1;mobile.resize(640,-10);assert.equal(mobile.properties.get('--tmath-exam-visible-top'),'0px');
mobile.visualViewport.pageTop=undefined;mobile.window.scrollY=25;mobile.visualViewport.offsetTop=15;mobile.scroll();
assert.equal(mobile.properties.get('--tmath-exam-visible-top'),'40px');
mobile.media(false);assert.equal(mobile.classes.size,0);assert.equal(mobile.properties.size,0);
mobile.media(true);assert.ok(mobile.classes.has('tmath-mobile-exam'));
mobile.page('results');assert.equal(mobile.classes.size,0);assert.equal(mobile.properties.size,0);
const legacy=setup({page:'exam',viewport:false,height:280});
assert.ok(legacy.classes.has('tmath-mobile-exam-short'));assert.equal(legacy.properties.size,0);
legacy.window.innerHeight=650;legacy.event('resize');assert.equal(legacy.classes.has('tmath-mobile-exam-short'),false);
const css=fs.readFileSync('public/style.css','utf8').split('/* Mobile viewport */')[1].split('/* Studio */')[0];
assert.match(css,/min-height:\s*0/);assert.match(css,/height:\s*min\(100dvh,/);
assert.match(css,/safe-area-inset-top/);assert.match(css,/safe-area-inset-bottom/);
assert.doesNotMatch(css,/position:\s*fixed/);
assert.match(css,/html\.tmath-mobile-exam body\[data-page=exam\]/);
const version=JSON.parse(fs.readFileSync('dist/version.json','utf8'));
assert.equal(version.version,'8.3.1');
assert.ok(fs.readFileSync('dist'+version.css,'utf8').includes('tmath-mobile-exam'));
assert.ok(fs.readFileSync('dist'+version.student,'utf8').includes('tmath-mobile-exam'));
console.log('PASS mobile exam viewport: phone-only activation; desktop unaffected; entry/exit; visual viewport height/top & keyboard; rotation; zoom; fallback; build inclusion');
