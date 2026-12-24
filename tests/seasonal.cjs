const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const api={};
vm.runInNewContext(fs.readFileSync('public/seasonal.js','utf8'),api);
for(const [day,key] of Object.entries({'01-01':'newYear','02-17':'tet','02-19':'tet','02-20':'',
 '03-14':'pi','04-26':'kings','09-02':'national','09-05':'school','09-25':'moon','10-20':'women','04-30':'unity','05-01':'labor','11-20':'teachers','11-24':'culture',
 '12-24':'christmas','12-25':'christmas','12-26':''})){
 assert.equal(api.tmathOccasion(new Date('2026-'+day)),key);
 if(key)assert.ok(api.tmathMark(key).src.startsWith('data:image/svg+xml,'));
}
assert.equal(api.tmathOccasion(new Date('2027-02-05T16:59:59Z')),'');
assert.equal(api.tmathOccasion(new Date('2027-02-05T17:00:00Z')),'tet');
assert.equal(api.tmathOccasion(new Date('2027-04-16')),'kings');
assert.equal(api.tmathOccasion(new Date('2027-09-15')),'moon');
assert.equal(api.tmathOccasion(new Date('2026-09-01T17:00:00Z')),'national');
assert.equal(api.tmathOccasion(new Date('2026-09-02T17:00:00Z')),'');
assert.equal(api.tmathOccasion(new Date('2026-03-07T16:59:59Z')),'');
assert.equal(api.tmathOccasion(new Date('2026-03-07T17:00:00Z')),'iwd');
assert.equal(api.tmathOccasion(new Date('2026-03-08T17:00:00Z')),'');
assert.notEqual(api.tmathMark('iwd').src,api.tmathMark('women').src);
