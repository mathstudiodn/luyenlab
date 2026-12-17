select
  to_regprocedure('public.studio_timed_assign(uuid[],uuid[],text,uuid[],text,timestamptz,timestamptz,integer,text,boolean,uuid,jsonb)') is not null as timed_01,
  to_regprocedure('public.studio_record_answers(text,uuid,jsonb)') is not null as journal_02,
  to_regprocedure('public.studio_question_quality(integer,boolean,uuid[])') is not null as quality_03,
  to_regprocedure('public.studio_weekly_goal(text,text,jsonb)') is not null as weekly_04,
  to_regprocedure('public.studio_teacher_class(text,text,text,text,boolean,integer,integer)') is not null as teacher_05;
