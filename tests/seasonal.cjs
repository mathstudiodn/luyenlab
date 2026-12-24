const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const api={};
vm.runInNewContext(fs.readFileSync('public/seasonal.js','utf8'),api);
for(const [day,key] of Object.entries({'01-01':'newYear','02-17':'tet','02-19':'tet','02-20':'',
 '03-14':'pi','04-30':'unity','05-01':'labor','11-20':'teachers','11-24':'culture',
 '12-24':'christmas','12-25':'christmas','12-26':''})){
 assert.equal(api.tmathOccasion(new Date('2026-'+day)),key);
 if(key)assert.ok(api.tmathMark(key).src.startsWith('data:image/svg+xml,'));
}
assert.equal(api.tmathOccasion(new Date('2027-02-05T16:59:59Z')),'');
assert.equal(api.tmathOccasion(new Date('2027-02-05T17:00:00Z')),'tet');
