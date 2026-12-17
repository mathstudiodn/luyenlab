import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {PGlite} from '@electric-sql/pglite';
const read=file=>fs.readFileSync(file,'utf8');
const ctx=vm.createContext({document:{addEventListener(){}}});
const run=s=>vm.runInContext(s,ctx);
run(read('public/roster.js'));
assert.equal(run("rosterKey('Thiện')"),'thien');
assert.equal(run("rosterRows([['Họ tên','Năm sinh'],['Thiện','2010']])[0].birth_year"),2010);
assert.throws(()=>run("rosterRows([['Họ tên','Năm sinh'],['Thiện','2010-01-01']])"));
assert.notEqual(run("rosterLabel({name:'Thiện',birth_year:2010})"),run("rosterLabel({name:'Thiện',birth_year:2011})"));
const db=new PGlite({extensions:{pgcrypto}});
await db.exec(`
create schema private;
create role anon;
create role authenticated;
create function studio_is_admin() returns boolean language sql as $$select true$$;
create schema extensions;
`);
await db.exec(read('supabase/students.sql'));
await db.exec(`
create table studio_v73_classes(id uuid primary key default gen_random_uuid(),name text unique);
create table studio_v73_members(class_id uuid references studio_v73_classes on delete cascade, student_id uuid references private.studio_students on delete cascade);
create table private.studio_v81_attempts(student_id uuid,attempt_id uuid,started_at timestamptz);
create table private.studio_v7_tasks(student uuid,id uuid,started timestamptz,submitted timestamptz,grades jsonb,questions jsonb);
create table private.studio_student_answers(student_id uuid,question_id uuid,skill_id text,track text,correct boolean,answered_at timestamptz,active_ms int,review_ms int,mode text,idle_capped boolean);
create table private.studio_learning_sessions(student_id uuid,active_ms int,ended_at timestamptz);
create table private.studio_learning_sections(student_id uuid,attempt_id uuid,section_id text,started_at timestamptz,active_ms int,limit_sec int,time_left_sec int,unanswered_at_end int);
`);
const migration=read('supabase/teacher-profile.sql');
await db.exec(migration);await db.exec(migration);
const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0].v;
const students=await query("select studio_import_roster($1) v",[JSON.stringify([{name:'Thiện',class:'10A',birth_year:2009},{name:'Thiện',birth_year:2010},{name:'Anh'}])]);
assert.equal(students[0].birth_year,2009);
const id=students[0].id;
await query("select studio_teacher_birth($1,2008) v",[id]);
await assert.rejects(query('select studio_teacher_birth($1,3000) v',[id]));
await db.query("insert into private.studio_student_results values($1,gen_random_uuid(),now(),'{\"verification\":\"server_snapshot\",\"scores\":{\"0\":1,\"1\":0.5}}')",[id]);
await db.query("insert into private.studio_student_answers select $1,gen_random_uuid(),'example','vn',false,now(),2000,0,'free',false from generate_series(1,8)",[id]);
const report=await query("select studio_teacher_class(p_search=>'thien',p_sort=>'birth_year') v");
assert.equal(report.total,2);
assert.equal(report.rows[0].average,75);
assert.deepEqual(report.rows.map(x=>x.birth_year),[2008,2010]);
assert.equal(report.weak.skill_id,'example');
assert.equal(report.errors.length,8);
assert.equal(report.median_ms,2000);
assert.equal((await query("select studio_teacher_class(p_class=>'none',p_filter=>'idle',p_limit=>1) v")).rows.length,1);
assert.equal((await query('select studio_teacher_profile($1) v',[id])).answers.length,8);
await db.exec(`
  with roster as (
    insert into private.studio_students(full_name,name_key,pin_hash)
      select 'Demo '||n,'demo '||n,'unusable' from generate_series(1,200) n returning id
  )
  insert into studio_v73_members(class_id,student_id)
    select c.id,r.id from studio_v73_classes c cross join roster r where c.name='10A';
`);
const seen=new Set();
for(let offset=0;offset<200;offset+=25){
  const rows=await query("select studio_teacher_class(p_search=>'demo',p_offset=>$1,p_limit=>25) v",[offset]);
  assert.equal(rows.total,200);
  assert.equal(rows.rows.length,25);
  for(const row of rows.rows)seen.add(row.id);
}
assert.equal(seen.size,200);
await db.exec('set role anon;');
await assert.rejects(query('select studio_teacher_names() v'));
await db.exec('reset role;create or replace function studio_is_admin() returns boolean language sql as $$select false$$;set role authenticated;');
await assert.rejects(query('select studio_teacher_class() v'));
await assert.rejects(query('select studio_teacher_profile($1) v',[id]));
await assert.rejects(query('select studio_teacher_birth($1,2002) v',[id]));
await db.close();
console.log('PASS teacher class, profiles, year, search, page, ACL');
