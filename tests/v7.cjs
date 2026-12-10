const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={esc:String,document:{addEventListener(){}},console};vm.createContext(c);vm.runInContext(fs.readFileSync('public/v7.js','utf8'),c);
const q={q:'Việt',why:'',choices:['một','hai'],statements:[],type:'mc',answer:'hai'};
const t={q:'English',why:'',choices:['one','two'],statements:[]};
assert.equal(c.v7Translated(q,t).answer,'two');assert.throws(()=>c.v7Translated(q,{...t,choices:['one']}));
assert.match(c.v7Controls({type:'essay'},0),/data-v7-math/);
assert.match(c.v7Controls({type:'essay'},0),/Google Drive/);
console.log('PASS: translation answer mapping, validation, essay input controls');
