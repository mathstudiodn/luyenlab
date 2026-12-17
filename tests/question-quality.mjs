import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
const migration=readFileSync('supabase/question-quality.sql','utf8');
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const stats=async(filter=false)=>(await db.query('select * from studio_question_quality(0,$1,null)',[filter])).rows;
try{
 await db.exec(`
 create role anon; create role authenticated;
 create schema private;
 create function studio_is_admin() returns boolean language sql as $$ select true $$;
 create function private.studio_student_from_token(text) returns uuid language sql as $$select case when $1='owner' then '${id(1)}'::uuid end$$;
 create table public.studio_questions(id uuid primary key,version integer,difficulty text,track text);
 create table private.studio_student_answers(student_id uuid,attempt_id uuid,question_id uuid,
   question_version integer,answered boolean,correct boolean,mode text,choice_index integer,active_ms integer,idle_capped boolean);
 insert into studio_questions values ('${id(1)}',1,'Easy','vn'),('${id(2)}',1,'Easy','vn'),('${id(3)}',1,'Easy','vn');
 insert into private.studio_student_answers
 select md5(i::text)::uuid,md5(i::text)::uuid,q.id,1,true,
   case when q.id='${id(1)}' then i<=15 else i>15 end,case when i<=15 then 'free' else 'timed' end,
   case when i>15 then 2 else 0 end,case when q.id='${id(1)}' then 90000 else 10000 end,false
 from generate_series(1,29) i cross join studio_questions q;
 `);
 await db.exec(migration);
 await db.exec(migration);
 assert.equal((await stats(true)).length,0);
 assert.equal((await stats())[0].expected_sec,null);
 await db.exec(`
 insert into private.studio_student_answers
 select '${id(1)}',md5('30')::uuid,q.id,1,true,q.id<>'${id(1)}','timed',2,
 case when q.id='${id(1)}' then 90000 else 10000 end,false from studio_questions q;
 insert into private.studio_student_answers values
 ('${id(2)}',md5('31')::uuid,'${id(1)}',1,false,false,'timed',null,200000,false),
 ('${id(2)}',md5('32')::uuid,'${id(1)}',0,true,false,'timed',null,200000,false);
 `);
 const item=(await stats(true)).find(r=>r.question_id===id(1));
 assert.equal(item.shown,31);
 assert.equal(item.total,30);
 assert.equal(Number(item.expected_sec),90);
 assert.equal(Number(item.rate),.5);
 assert.equal(Number(item.discrimination),-1);
 assert.equal(item.suspect_option,2);
 assert.deepEqual(item.flags,['hard','key','slow','negative']);
 const times=async token=>(await db.query('select * from studio_expected_times($1,$2)',[token,[id(1)]])).rows;
 await db.exec('set role anon');
 await assert.rejects(stats(),/permission denied/);
 await assert.rejects(times('wrong'),/expired/);
 assert.equal(Number((await times('owner'))[0].expected_sec),90);
 await db.exec(`reset role; create or replace function studio_is_admin() returns boolean language sql as $$ select false $$;set role authenticated`);
 await assert.rejects(stats(),/Admin required/);
 console.log('PASS question quality, 29/30, discrimination, wrong distractor, timing, versions and authorization');
}finally{await db.close();}
