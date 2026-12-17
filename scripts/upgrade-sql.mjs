// Produce one PostgreSQL statement for editors that run only the current block.
import {readFileSync} from 'node:fs';
export const upgrades=['timed-assignments','journal','question-quality','weekly','teacher-profile'];
export const source=name=>readFileSync('supabase/'+name+'.sql','utf8');
export function upgradeSQL(){
  const commands=upgrades.map(name=>{
    const sql=source(name);
    const body=sql.match(/^begin;\s*([\s\S]+?)^commit;\s*$/m)?.[1];
    if(!body||/\$(tmath|migration)\$|^(begin|commit);/m.test(body))throw Error(name);
    const lines=body.split('\n').filter(line=>line.trim()&&!line.trimStart().startsWith('--'));
    return "  stage := '"+name+"';\n  EXECUTE $migration$\n"+lines.join('\n')+"\n  $migration$;";
  });
  return `DO $tmath$
DECLARE stage text := 'preflight';
BEGIN
  IF to_regclass('private.studio_v81_attempts') IS NULL OR
     to_regclass('private.studio_v7_tasks') IS NULL OR
     to_regclass('public.studio_v73_classes') IS NULL OR
     to_regclass('public.studio_catalog') IS NULL OR
     NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema='public' AND table_name='studio_questions' AND column_name='vietmath') THEN
    RAISE EXCEPTION 'TMath requires v7, v73, v81, v84 and catalog. Check project and earlier migrations.';
  END IF;
${commands.join('\n')}
  NOTIFY pgrst, 'reload schema';
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'TMath [%] %',stage,SQLERRM USING ERRCODE=SQLSTATE;
END
$tmath$;\n`;
}
