const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('dist/index.html','utf8');
const {css}=JSON.parse(fs.readFileSync('dist/version.json','utf8'));
const styles=fs.readFileSync('dist'+css,'utf8');
assert.ok(styles.includes('.hero'));
assert.ok(html.includes('<style id="tmath-ui">'+styles+'</style>'));
assert.ok(!html.includes('href="'+css+'"'));
assert.ok(!fs.readFileSync('dist/sw.js','utf8').includes(css));
