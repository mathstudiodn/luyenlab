import {readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-direct.mjs'],{stdio:'inherit'});
for(const file of readdirSync('tests').filter(f=>/\.(cjs|mjs)$/.test(f)&&f!=='browser-v81.cjs')){
  console.log('\n== '+file+' ==');execFileSync(process.execPath,['tests/'+file],{stdio:'inherit'});
}
