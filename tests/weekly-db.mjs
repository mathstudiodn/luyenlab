import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const student='00000000-0000-0000-0000-000000000001';
await db.exec(`
create role anon;
create role authenticated;
create schema private;
create table private.studio_students(id uuid primary key);
insert into private.studio_students values('${student}');
create function private.studio_student_from_token(text) returns uuid language sql as $$
select case when $1='valid' then '${student}'::uuid end $$;
create table studio_questions(id integer,version integer,track text,topic text,grade integer,catalog_id uuid,status text,type text,vietmath boolean);
create table studio_catalog(tree jsonb);
create table studio_v7_translations(question_id integer,source_version integer);
insert into studio_questions values
(1,1,'vn','Test',10,'${student}','published','mc',false),
(2,2,'vn','Test',10,'${student}','published','mc',true),
(3,2,'vn','Test',10,'${student}','draft','mc',false);
insert into studio_v7_translations values(1,1),(2,2),(3,2);
insert into studio_catalog values('{"grades":[{"grade":10,"chapters":[{"name":"Test","lessons":[{"id":"${student}"}]}]}]}');
`);
const sql=fs.readFileSync('supabase/weekly.sql','utf8');
await db.exec(sql);
await db.exec(sql);
const rows=(await db.query('select * from studio_course_counts()')).rows;
assert.equal(Number(rows.find(r=>r.route==='vn').questions),1);
assert.equal(Number(rows.find(r=>r.route==='vietmath').questions),2);
const goal=hours=>db.query("select studio_weekly_goal('valid','vn',$1) v",[JSON.stringify({hours,weeks:7,target:8})]);
await assert.rejects(goal(4));
assert.equal((await goal(5)).rows[0].v.target,8);
await assert.rejects(db.query("select studio_weekly_goal('invalid','vn')"));
await db.exec("delete from private.studio_students");
assert.equal((await db.query('select * from private.studio_weekly_goals')).rows.length,0);
await db.close();
console.log('PASS weekly migration, scope, session checks, goals and cascade');
