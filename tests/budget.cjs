const {readFileSync}=require('node:fs');
const {gzipSync}=require('node:zlib');
const assert=require('node:assert/strict');
const manifest=JSON.parse(readFileSync('dist/version.json'));
const student=readFileSync('dist'+manifest.student);
const bytes=gzipSync(student).length;
console.log('Student JavaScript gzip',bytes,'bytes');
assert.ok(bytes<=110*1024,'Student bundle exceeds 110 KiB');
for(const name of ['adminWorkspace','openQuestionEditor','catalogAdmin','adminImport','issueRosterPins']){
  assert.ok(!student.includes('function '+name+'('),'Admin function in student bundle: '+name);
}
