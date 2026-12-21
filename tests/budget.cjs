const {readFileSync}=require('node:fs');
const {gzipSync}=require('node:zlib');
const assert=require('node:assert/strict');
const manifest=JSON.parse(readFileSync('dist/version.json'));
const student=readFileSync('dist'+manifest.student);
const bytes=gzipSync(student).length;
console.log('Student JavaScript gzip',bytes,'bytes');
assert.ok(bytes<=110*1024,'Student bundle exceeds 110 KiB');
for(const name of ['adminWorkspace','openQuestionEditor','catalogAdmin','adminImport','issueRosterPins','examStudio','v73Backup','v73Restore','v8TexBundle','v7PDF','importPreview','patchBankRows','showAdminView','weeklyGo','showSkills']){
  assert.ok(!student.includes('function '+name+'('),'Admin function in student bundle: '+name);
}

for(const rpc of ['studio_admin_student_history','studio_class_outcomes','studio_class_period','studio_timed_assign','studio_v73_assign','studio_v7_grade_list']){
  assert.ok(!student.includes(rpc),'Teacher request in student bundle: '+rpc);
}
