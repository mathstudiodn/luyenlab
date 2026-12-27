const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c={esc:String,richText:String,document:{addEventListener(){}},console};vm.createContext(c);vm.runInContext(fs.readFileSync('public/v7.js','utf8'),c);
assert.match(c.essayControls('',{},0),/data-v7-math/);
assert.match(c.essayControls('',{},0),/Google Drive/);
vm.runInContext(fs.readFileSync('public/workspaces.js','utf8'),c);
assert.deepEqual(Array.from(vm.runInContext('workspaceGroups[0][3].map(([k])=>k)',c)),
  ['overview','bank','v8library','editor','tex','pdf','catalog','v8quality','coverage','reports']);
assert.doesNotMatch(c.workspaceNav.call(Object.assign(c,{adminView:'overview'})),/Câu tương tự|VietMath/);
console.log('PASS: Question Studio navigation and essay input controls');
