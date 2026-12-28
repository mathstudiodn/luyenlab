import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { buildSync, transformSync } from 'esbuild';
import { parse } from 'acorn';

// Use the same public Supabase project for the browser and the admin RPC.
const context={window:{}};
runInNewContext(readFileSync('public/config.js','utf8'),context);
const defaults=context.window.STUDIO_CONFIG||{};
const url=process.env.SUPABASE_URL?.trim()||process.env.Project_URL?.trim()||defaults.url;
const key=process.env.SUPABASE_PUBLISHABLE_KEY?.trim()||process.env.Publishable_key?.trim()||defaults.key;
if(!url||new URL(url).protocol!=='https:'||!key?.startsWith('sb_publishable_')){
  throw new Error('Set an HTTPS SUPABASE_URL and an sb_publishable_ key for this project.');
}
const config=JSON.stringify({url,key});
rmSync('dist',{recursive:true,force:true});
cpSync('public','dist',{recursive:true,filter:path=>!/(^|[\\/])(?:__MACOSX|\._[^/]*|\.DS_Store)$/.test(path)});
writeFileSync('dist/config.js','window.STUDIO_CONFIG='+config+';\n');
mkdirSync('server-config',{recursive:true});
writeFileSync('server-config/supabase-public.mjs','export default '+config+';\n');
// Pinned upstream npm archive (@rod2ik/tikzjax); Pages serves the compiler locally.
mkdirSync('dist/vendor/tikzjax',{recursive:true});
execFileSync('tar',['-xzf','scripts/tikzjax-1.6.0.tgz','-C','dist/vendor/tikzjax','--strip-components=2','package/dist']);
execFileSync('tar',['-xzf','scripts/tikzjax-1.6.0.tgz','-C','dist/vendor/tikzjax','--strip-components=1','package/LICENSE','package/README.md']);

// Maintain classic global scope across the two bundles. Do not mangle shared identifiers.
const adminFiles=['bank-drawer.js','import-cards.js','assignment-admin.js','roster.js','teacher-profile.js','exam-assignment.js','exam-library.js','gradebook.js','question-quality.js','imports.js','tikz.js','bank-notes.js','import-review.js','recognition.js','vendor/jszip.min.js','ocr.js','classification.js'];
const coreFiles=['routes.js','ui.js','seasonal.js','hsg.js','mathjax-config.js','vietmath.js','catalog-seed.js','question-bank.js','short-keys.js','students.js','tables.js','media.js','learning.js','portal.js','presentation.js','sat-tools.js','workspaces.js','analytics-v61.js','v7.js','v73.js','v8.js','exam-formats.js','journal.js','skill-engine.js','weekly.js','privacy.js','app.js','mobile-exam.js'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);
mkdirSync('dist/assets',{recursive:true});
function asset(name,extension,contents){const filename=name+'.'+hash(contents)+'.'+extension;writeFileSync('dist/assets/'+filename,contents);return '/assets/'+filename;}
// Separate declarations without changing source-file tests or global names.
const sourceApp=readFileSync('public/app.js','utf8'),sourceImports=readFileSync('public/imports.js','utf8');
function partition(source,names){const nodes=parse(source,{ecmaVersion:'latest',sourceType:'script'}).body.filter(n=>n.type==='FunctionDeclaration'&&names.includes(n.id.name));if(nodes.length!==names.length)throw Error('Bundle partition names changed');let rest=source;for(const n of [...nodes].reverse())rest=rest.slice(0,n.start)+rest.slice(n.end);return {rest,selected:nodes.map(n=>source.slice(n.start,n.end)).join('\n;\n')};}
const appParts=partition(sourceApp,['writeCatalog','catalogAdmin','importChapterKey','importChapterOptions','importSkills','texAdmin','adminImport','deleteCatalog','matchesBankFilters','bankSelectionStatus','renderSavedBank','openQuestionEditor','deleteBankQuestions','questionEditor','updateAnswerFields','editorAnswers','fields','adminWorkspace']);
const importParts=partition(sourceImports,['formatQuestionMath']);
const readJS=file=>readFileSync('public/'+file,'utf8');
function teacherBlock(file,from,to){
 const src=readJS(file),a=src.indexOf(from),b=src.indexOf(to,a);
 if(a<0||b<=a)throw Error('Missing teacher section: '+file);
 return {selected:src.slice(a,b),rest:src.slice(0,a)+src.slice(b)};
}
const teacherParts={
 'learning.js':teacherBlock('learning.js','function coveragePanel(','function reportQuestion('),
 'portal.js':partition(readJS('portal.js'),['showStudentRecords','wordQuestionBlocks']),
 'students.js':partition(readJS('students.js'),['studentAdminPanel','listStudents','issuePin']),
 'v73.js':teacherBlock('v73.js','async function v73Write','function v73DraftKey'),
 'v8.js':teacherBlock('v8.js','const v8ImportMedia','function v8Diagnostic'),
 'workspaces.js':partition(readJS('workspaces.js'),['compactWorkspaceNav','workspaceNav','syncWorkspace','workspaceOverview','examStudio','generateWorkspaceExam','savedExamsPanel','assignedPanel','analyticsPanel','matrixRow','matrixTotals','draftListHtml','printPracticePaper']),
 'v7.js':partition(readJS('v7.js'),['v7PDF','v7Grading','v7AI'])
};
const weeklyParts=partition(readJS('weekly.js'),['weeklyChooser']);
const journalParts=readJS('journal.js').split('\n');
const reportReaders=journalParts.filter(l=>/^const journal(Answers|Sessions)=/.test(l));
const learning=asset('learning','js',transformSync([...reportReaders,readJS('skill-dashboard.js'),weeklyParts.rest].join('\n;\n'),{target:'es2022',minifyWhitespace:true,minifySyntax:true}).code);
const lazyCore={'weekly.js':weeklyParts.selected,
 'journal.js':journalParts.filter(l=>!reportReaders.includes(l)).join('\n')};
function bundle(name,files){const source=files.map(file=>teacherParts[file]?.rest??lazyCore[file]??(file==='vietmath.js'?'const vietmathPaths='+readFileSync('public/templates/vietmath.json','utf8')+';'+readFileSync('public/vietmath.js','utf8'):file==='app.js'?appParts.rest:file==='imports.js'?importParts.rest:readFileSync('public/'+file,'utf8'))).join('\n;\n')+'\n;'+(name==='admin'?[appParts.selected,...Object.values(teacherParts).map(p=>p.selected)].join('\n;\n'):importParts.selected);return asset(name,'js',transformSync(source,{loader:'js',target:'es2022',minifyWhitespace:true,minifySyntax:true,minifyIdentifiers:false,legalComments:'inline'}).code);}
const motion=asset('motion','js',buildSync({
 entryPoints:['scripts/interface-motion.js'],bundle:true,write:false,minify:true,target:'es2020',format:'iife'
}).outputFiles[0].contents);
const admin=bundle('admin',adminFiles),core=bundle('student',coreFiles);
const styles=['theme','style','teacher-profile','skill-dashboard','weekly','preferences'];
const stylesheet=styles.map(name=>readFileSync('public/'+name+'.css','utf8')).join('\n');
// Ship the shell and its styles atomically, including offline navigations.
const cssText=transformSync(stylesheet,{loader:'css',minify:true}).code;
if(/<\/style/i.test(cssText))throw Error('Unexpected style terminator');
const css=asset('tmath','css',cssText); // standalone style guide and version manifest
const icon=asset('tmath','svg',readFileSync('public/tmath.svg')),reference=asset('sat-reference','png',readFileSync('public/sat-reference.png'));
mkdirSync('dist/vendor/supabase-2.49.1',{recursive:true});
cpSync('node_modules/@supabase/supabase-js/dist/umd','dist/vendor/supabase-2.49.1',{recursive:true});
mkdirSync('dist/vendor/mathjax-3.2.2',{recursive:true});
// Keep lazy TeX packages, alternate renderer and accessibility modules used by the MathJax menu.
for(const path of ['tex-chtml.js','input/tex/extensions','output/chtml/fonts/woff-v2','output/svg','output/svg.js','a11y','sre']){
  cpSync('node_modules/mathjax/es5/'+path,'dist/vendor/mathjax-3.2.2/'+path,{recursive:true});
}
for(const file of ['run-tex.min.js','tikzjax.js','tikzjax.min.js','fonts.css','fonts.min.css']){
  rmSync('dist/vendor/tikzjax/'+file);
}
for(const [src,dest] of [['node_modules/@supabase/supabase-js/LICENSE','dist/vendor/supabase-2.49.1/LICENSE'],['node_modules/mathjax/LICENSE','dist/vendor/mathjax-3.2.2/LICENSE']])try{cpSync(src,dest);}catch{}
writeFileSync('dist/config.js','window.STUDIO_CONFIG='+config+';window.TMATH_LOG_ERRORS='+String(process.env.ERROR_LOGGING==='true')+';window.TMATH_LEARNING_ASSET='+JSON.stringify(learning)+';window.TMATH_ADMIN_ASSET='+JSON.stringify(admin)+';\n');
const site=new URL(process.env.SITE_URL||'https://tmath.id.vn').origin;
const description='Trang học Toán của thầy và các em. Luyện THPT, VietMath và SAT, làm bài thầy giao và xem lại tiến bộ.';
const metadata=[
  '<meta name="description" content="'+description+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:locale" content="vi_VN">',
  '<meta property="og:title" content="TMath – Luyện Toán và thi thử">',
  '<meta property="og:description" content="'+description+'">',
  '<meta property="og:url" content="'+site+'/">',
  '<meta property="og:image" content="'+site+'/icon-512.png">',
  '<link rel="manifest" href="/manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="/icon-192.png">'
].join('');
let html=readFileSync('public/index.html','utf8').replace(/<script\b[^>]*><\/script>/g,'').replace(/<link rel="stylesheet" href="style\.css[^"]*">/,()=>'<style id="tmath-ui">'+cssText+'</style>').replaceAll('/tmath.svg?v=tmath8',icon).replace('/sat-reference.png',reference).replace('</title>','</title>'+metadata);
html=html.replace('<body>','<script defer src="/config.js"></script><script defer src="/vendor/supabase-2.49.1/supabase.js"></script><script defer src="'+core+'"></script><script defer src="'+motion+'"></script><meta name="mathjax-src" content="/vendor/mathjax-3.2.2/tex-chtml.js"><body>');
const worker=readFileSync('scripts/offline.js','utf8');
const buildId=hash(worker+core+admin+learning+css+html+config+['calculator.js','calculator.css','index.html'].map(f=>readFileSync('public/calculator/'+f,'utf8')).join(''));
html=html.replace('V8.3.1 · source','V8.3.1 · '+buildId).replace('<meta name="theme-color"','<meta name="tmath-build" content="8.3.1 '+buildId+'"><meta name="theme-color"');
writeFileSync('dist/index.html',html);
const shell=[core,motion,icon,'/vendor/supabase-2.49.1/supabase.js','/config.js'];
writeFileSync('dist/sw.js','const BUILD_ID='+JSON.stringify(buildId)+', SHELL_PATHS='+JSON.stringify(shell)+';\n'+worker);
writeFileSync('dist/version.json',JSON.stringify({version:'8.3.1',build:buildId,student:core,admin,learning,css},null,2)+'\n');
// Do not publish unbundled JavaScript and CSS alongside optimized assets.
for(const file of readdirSync('public'))if(/\.(?:js|css)$/.test(file)&&file!=='config.js')rmSync('dist/'+file);
const origin=new URL(url).origin;
// Desmos is allowed to evaluate strings ONLY in the opaque-origin calculator frame.
const csp="default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: "+origin+"; font-src 'self' data:; connect-src 'self' "+origin+" "+origin.replace('https:','wss:')+"; worker-src 'self' blob:; frame-src 'self'";
// Hash the small frame bootstrap to avoid relying on same-origin script resolution
// in a sandboxed, opaque-origin document.
const calcBootstrap=readFileSync('public/calculator/calculator.js','utf8');
const calcHash=createHash('sha256').update(calcBootstrap).digest('base64');
writeFileSync('dist/calculator/index.html',readFileSync('public/calculator/index.html','utf8').replace('<link rel="stylesheet" href="/calculator/calculator.css">','<style>'+readFileSync('public/calculator/calculator.css','utf8')+'</style>').replace('<script defer src="/calculator/calculator.js"></script>','').replace('</body>','<script>'+calcBootstrap+'</script></body>'));
const calcCsp="default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'self'; sandbox allow-scripts; script-src 'sha256-" + calcHash + "' https://www.desmos.com https://desmos.com 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://www.desmos.com https://desmos.com; img-src 'self' data: blob: https://www.desmos.com https://desmos.com; font-src 'self' data: https://www.desmos.com https://desmos.com; connect-src https://www.desmos.com https://desmos.com; worker-src blob:; frame-src 'none'";
const headers='/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=31536000\n  Content-Security-Policy: '+csp+'\n  Cache-Control: no-cache, must-revalidate\n'+['/assets/*','/vendor/mathjax-3.2.2/*','/vendor/supabase-2.49.1/*'].map(path=>path+'\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n').join('')+['/calculator','/calculator/','/calculator/index.html'].map(path=>path+'\n  ! Content-Security-Policy\n  Content-Security-Policy: '+calcCsp+'\n  ! X-Frame-Options\n  X-Frame-Options: SAMEORIGIN\n').join('');
writeFileSync('dist/_headers',headers);
console.log('TMath 8.3.1:',buildId,core,admin,css);

// Separate static reference, built from the shared UI without the TMath runtime.
const guide=asset('styleguide','js',['routes.js','ui.js','styleguide.js'].map(readJS).join('\n;\n'));
mkdirSync('dist/styleguide',{recursive:true});
writeFileSync('dist/styleguide/index.html',`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Thành phần giao diện TMath</title><link rel="stylesheet" href="${css}"><script defer src="${guide}"></script><main class="ui-guide"></main></html>`);
