const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('public/routes.js','utf8')+';'+fs.readFileSync('public/imports.js','utf8')+'\n'+fs.readFileSync('public/tables.js','utf8'),ctx);
const {parseQuestionTable:parse,tableSerialize:serialize,markdownQuestionTable:markdown,renderTableHTML:render,tableMarkdown:toMarkdown}=ctx;
const tex=String.raw`\begin{tabular}{|c|c|c|c|c|}
\hline
\hfil\multirow{2}{*}{\textbf{State}}\hfill & \multicolumn{4}{c|}{\textbf{Power capacity}} \\
\cline{2-5}
& \textbf{Low} & \textbf{Medium} & \textbf{High} & \textbf{Total} \\
\hline
Texas & 4 & 2 & 3 & 9 \\
\hline
California & 1 & 0 & 1 & 2 \\
\hline
Oregon & 1 & 0 & 1 & 2 \\
\hline
Indiana & 0 & 2 & 0 & 2 \\
\hline
Colorado & 1 & 1 & 0 & 2 \\
\hline
Iowa & 2 & 0 & 0 & 2 \\
\hline
Oklahoma & 1 & 0 & 0 & 1 \\
\hline
\multicolumn{1}{|c|}{\textbf{Total}} & 10 & 5 & 5 & 20 \\
\hline
\end{tabular}`;
const t=parse(tex);assert.equal(t.rows.length,10);assert.equal(t.rows[0][0].rowspan,2);assert.equal(t.rows[0][1].colspan,4);assert.equal(t.rows[9][4].text,'20');assert.equal(t.occupied[1][0],t.rows[0][0]);
const html=render(t,x=>x.replace(/&/g,'&amp;').replace(/</g,'&lt;'));assert.match(html,/<td rowspan="2" colspan="1"[^>]*><strong>State<\/strong>/);assert.match(html,/<td rowspan="1" colspan="4"[^>]*><strong>Power capacity<\/strong>/);
assert.equal(JSON.stringify(parse(serialize(t)).rows),JSON.stringify(t.rows));assert.equal(JSON.stringify(markdown(toMarkdown(t)).rows),JSON.stringify(t.rows));
const md=markdown('| {rowspan=2} **State** | {colspan=4} **Power capacity** |\n| :---: | :---: | :---: | :---: | :---: |\n| | Low | Medium | High | Total |\n| Texas | 4 | 2 | 3 | 9 |');assert.equal(md.rows[0][1].colspan,4);assert.equal(md.rows[0][0].rowspan,2);
const combined=parse(String.raw`\begin{tabular}{ccc}\multicolumn{2}{c}{\multirow{2}{*}{A}} & B \\ & & C \\ \end{tabular}`);assert.equal(combined.rows[0][0].colspan,2);assert.equal(combined.rows[0][0].rowspan,2);assert.equal(JSON.stringify(parse(serialize(combined)).rows),JSON.stringify(combined.rows));
assert.throws(()=>parse(String.raw`\begin{tabular}{cc}\multicolumn{3}{c}{A} \\ \end{tabular}`));assert.throws(()=>parse(String.raw`\begin{tabular}{cc}\multirow{2}{*}{A}&B\\ X&C\\\end{tabular}`));
const normal=parse(String.raw`\begin{tabular}{lr}A & $x^2$ \\ B & 2 \\ \end{tabular}`);assert.equal(normal.rows[0][1].align,'r');assert.match(render(normal,x=>x),/\\\(x\^2\\\)/);
console.log('PASS: user example, LaTeX/Markdown roundtrip, nested spans, invalid spans, original table, math rendering');
