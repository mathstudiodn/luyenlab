const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({});
for(const name of ['routes','ui'])vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8'),context);
for(const id of ['vn','vietmath','sat','hsg']){
 const html=context.trackOptions(id);
 assert.equal((html.match(/ selected/g)||[]).length,1);
 assert.ok(html.includes('value="'+id+'" selected'));
 assert.deepEqual([...html.matchAll(/>([^<]+)<\/option>/g)].map(m=>m[1]),['THPT','VietMath','SAT','HSG']);
}
for(const file of fs.readdirSync('public').filter(f=>f.endsWith('.js')&&f!=='routes.js')){
 const code=fs.readFileSync('public/'+file,'utf8');
 assert.doesNotMatch(code,/\(\?<[!=]/,"Safari < 16.4: "+file);
 assert.doesNotMatch(code,/<option\s+value=["'](?:vn|sat|vietmath|hsg)["']/,file);
 assert.doesNotMatch(code,/\[(?:['"](?:vn|sat|vietmath|hsg)['"],\s*){3}['"](?:vn|sat|vietmath|hsg)['"]\]/,file);
}
