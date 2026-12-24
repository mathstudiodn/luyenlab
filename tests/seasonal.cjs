const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const api={};
vm.runInNewContext(fs.readFileSync('public/seasonal.js','utf8'),api);
const calendar={
 '01-01':'newYear','02-14':'valentine','02-15':'','02-16':'tet','02-17':'tet','02-19':'tet','02-20':'',
 '03-08':'iwd','03-14':'pi','04-09':'birthday','04-10':'birthday','04-11':'','04-26':'kings',
 '04-30':'unity','05-01':'labor','07-27':'tribute','09-02':'national','09-05':'','09-25':'',
 '10-20':'women','10-31':'halloween','11-20':'teachers','11-24':'culture',
 '12-24':'christmas','12-25':'christmas','12-26':''
};
const files=new Set();
for(const [day,key] of Object.entries(calendar)){
 assert.equal(api.tmathOccasion(new Date('2026-'+day)),key,day);
 if(key){
  const file=api.tmathMark(key).src;
  assert.ok(fs.existsSync('public'+file));
  files.add(file);
 }
}
assert.equal(files.size,16);
for(const [date,key] of Object.entries({
 '2027-02-04T16:59:59Z':'','2027-02-04T17:00:00Z':'tet','2027-04-16':'kings',
 '2026-03-07T16:59:59Z':'','2026-03-07T17:00:00Z':'iwd','2026-03-08T17:00:00Z':'',
 '2033-04-09':'kings','2033-04-10':'birthday','2048-02-14':'tet'
}))assert.equal(api.tmathOccasion(new Date(date)),key,date);
