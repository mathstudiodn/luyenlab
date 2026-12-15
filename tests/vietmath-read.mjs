import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const db = new PGlite();
const policies = fs.readFileSync('supabase/v7.sql','utf8').split('\n')
  .filter(line => /^create policy v7_(read|write) /.test(line)).join('\n');
await db.exec(`
  create role anon;
  create role authenticated;
  create function studio_is_admin() returns boolean language sql as 'select true';
  revoke all on function studio_is_admin() from public;
  grant execute on function studio_is_admin() to authenticated;
  create table studio_questions(id int, version int, status text);
  create table studio_v7_translations(question_id int, source_version int);
  insert into studio_questions values (1,2,'published'),(2,1,'draft');
  insert into studio_v7_translations values (1,2),(1,1),(2,1);
  grant select on studio_questions, studio_v7_translations to anon, authenticated;
  alter table studio_v7_translations enable row level security;
  ${policies}
`);
for (const migration of ['',fs.readFileSync('supabase/v7-guest-read.sql','utf8')]) {
  if (migration) await db.exec(migration);
  await db.exec('set role anon');
  const query = 'select * from studio_v7_translations';
  assert.deepEqual((await db.query(query)).rows,[{question_id:1,source_version:2}]);
  await db.exec('reset role; set role authenticated');
  assert.equal((await db.query(query)).rows.length,3);
  await db.exec('reset role');
}
await db.close();
console.log('PASS VietMath guest and admin translation visibility');
