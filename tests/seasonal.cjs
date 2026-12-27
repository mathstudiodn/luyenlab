const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const api={};
vm.runInNewContext(fs.readFileSync('public/seasonal.js','utf8'),api);
const calendar={
 '01-01':'newYear','02-14':'valentine','02-15':'','02-16':'tet','02-17':'tet','02-19':'tet','02-20':'',
 '03-08':'iwd','03-14':'pi','04-09':'birthday','04-10':'birthday','04-11':'','04-26':'kings',
 '04-30':'unity','05-01':'labor','07-27':'tribute','09-02':'national','09-05':'','09-25':'moon',
 '10-20':'women','10-31':'halloween','11-19':'men','11-20':'teachers','11-24':'culture',
 '12-24':'christmas','12-25':'christmas','12-26':''
};
const files=new Set();
for(const [day,key] of Object.entries(calendar)){
 assert.equal(api.tmathOccasion(new Date('2026-'+day)),key,day);
 if(key){
  const file=api.tmathMark(key).src;
  files.add(file);
 }
}
assert.equal(files.size,18);
for(const [date,key] of Object.entries({
 '2027-02-04T16:59:59Z':'','2027-02-04T17:00:00Z':'tet','2027-04-16':'kings',
 '2026-03-07T16:59:59Z':'','2026-03-07T17:00:00Z':'iwd','2026-03-08T17:00:00Z':'',
 '2033-04-09':'kings','2033-04-10':'birthday','2048-02-14':'tet'
}))assert.equal(api.tmathOccasion(new Date(date)),key,date);
for(const [date,key] of Object.entries({
 '2026-09-24T16:59:59Z':'','2026-09-24T17:00:00Z':'moon','2026-09-25T17:00:00Z':'',
 '2027-09-15':'moon','2028-10-03':'moon','2026-11-18T17:00:00Z':'men',
 '2026-11-19T16:59:59Z':'men','2026-11-19T17:00:00Z':'teachers'
}))assert.equal(api.tmathOccasion(new Date(date)),key,date);
for(const file of files){
 const webp=fs.readFileSync('public'+file);
 assert.equal(webp.toString('ascii',8,16),'WEBPVP8X',file);
 assert.ok(webp[20]&0x10,'Missing WebP alpha flag: '+file);
}
for(const [instant,key] of Object.entries({
 '2026-02-15T23:59:00+07:00':'','2026-02-16T00:01:00+07:00':'tet',
 '2026-02-16T23:59:00+07:00':'tet','2026-02-17T00:01:00+07:00':'tet',
 '2026-02-19T23:59:00+07:00':'tet','2026-02-20T00:01:00+07:00':'',
 '2026-12-31T23:59:00+07:00':'','2027-01-01T00:01:00+07:00':'newYear'
}))assert.equal(api.tmathOccasion(new Date(instant)),key,instant);
api.document={querySelector:()=>({closest:()=>null})};
assert.doesNotThrow(()=>api.paintSeason('tet'));
