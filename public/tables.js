// Tables are stored as LaTeX in existing text fields (no database migration).
function tableGroup(s, at) {
  while (/\s/.test(s[at] || '') && at<s.length) at++;
  if(s[at]!=='{') throw Error('Thiếu nhóm {...} trong lệnh bảng.');
  let depth=1, i=at+1;
  for(;i<s.length;i++){if(s[i]==='\\'){i++;continue;} if(s[i]==='{')depth++; if(s[i]==='}'&&!--depth)return [s.slice(at+1,i),i+1];}
  throw Error('Thiếu dấu } trong lệnh bảng.');
}
function tableCell(raw, align) {
  let text=raw.trim(), colspan=1,rowspan=1, seen=new Set();
  for(;;){
    text=text.replace(/^(?:\\(?:hfil(?:l)?|hfill)\b\s*)+/,'').replace(/(?:\s*\\(?:hfil(?:l)?|hfill)\b)+$/,'').trim();
    const m=/^\\(multicolumn|multirow)\b/.exec(text); if(!m)break;
    if(seen.has(m[1]))throw Error('Lệnh gộp ô bị lặp.');seen.add(m[1]);
    let [n,p]=tableGroup(text,m[0].length),[spec,q]=tableGroup(text,p),[body,end]=tableGroup(text,q);
    if(text.slice(end).trim()||!/^\d+$/.test(n.trim())||+n<1||+n>100)throw Error('Số ô gộp phải là số nguyên dương (tối đa 100).');
    if(m[1]==='multicolumn'){if(!/^\s*\|*[lcr]\|*\s*$/.test(spec))throw Error('Căn lề ô gộp phải là l, c hoặc r.');colspan=+n;align=spec.match(/[lcr]/)[0];}else rowspan=+n;
    text=body;
  }
  return {text,colspan,rowspan,align};
}
function tableLayout(rawRows,columns,math=false){
  if(!rawRows.length||rawRows.length>100||!columns.length||columns.length>40)throw Error('Bảng tối đa 100 hàng và 40 cột.');
  const occupied=rawRows.map(()=>Array(columns.length).fill(null)), rows=[];
  rawRows.forEach((raw,r)=>{
    let c=0;const cells=[];
    for(const value of raw){
      if(c>=columns.length)throw Error('Hàng '+(r+1)+' có quá nhiều ô.');
      if(occupied[r][c] && !value.trim()){c++;continue;}
      if(occupied[r][c])throw Error('Hàng '+(r+1)+', cột '+(c+1)+' nằm trong ô gộp; hãy để trống vị trí này.');
      const cell={...tableCell(value,columns[c]),r,c};
      if(c+cell.colspan>columns.length||r+cell.rowspan>rawRows.length)throw Error('Ô gộp vượt kích thước bảng tại hàng '+(r+1)+', cột '+(c+1)+'.');
      for(let y=r;y<r+cell.rowspan;y++)for(let x=c;x<c+cell.colspan;x++){
        if(occupied[y][x])throw Error('Các ô gộp bị chồng lên nhau.');occupied[y][x]=cell;
      }
      cells.push(cell);c+=cell.colspan;
    }
    if(occupied[r].some(v=>!v))throw Error('Hàng '+(r+1)+' chưa đủ '+columns.length+' cột.');
    rows.push(cells);
  });
  return {rows,columns,math,occupied};
}
function parseQuestionTable(source) {
  const match=source.trim().match(/^\\begin\{(tabular|array)\}\s*\{([lcr|\s]+)\}([\s\S]*?)\\end\{\1\}$/);
  if(!match)throw Error('Cần bảng tabular hoặc array với cột l, c, r và dấu |.');
  const columns=[...match[2]].filter(c=>'lcr'.includes(c)),rows=[];
  let row=[],cell='',depth=0;
  const finish=()=>{row.push(cell.trim());rows.push(row);row=[];cell='';};
  const body=match[3];
  for(let i=0;i<body.length;){
    const t=body.slice(i).match(/^\\[a-zA-Z]+|^\\[\s\S]|^[\s\S]/)[0];i+=t.length;
    if(!depth && ['\\hline','\\toprule','\\midrule','\\bottomrule'].includes(t))continue;
    if(!depth && t==='\\cline'){const [range,end]=tableGroup(body,i);if(!/^\s*\d+\s*-\s*\d+\s*$/.test(range))throw Error('Sai cú pháp cline.');i=end;continue;}
    if(!depth&&t==='&'){row.push(cell.trim());cell='';continue;}
    if(!depth&&t==='\\\\'){finish();continue;}
    if(t==='{')depth++;if(t==='}')depth--;if(depth<0)throw Error('Thừa dấu } trong ô.');cell+=t;
  }
  if(depth)throw Error('Thiếu dấu } trong ô.');
  if(row.length||cell.trim()||!rows.length)finish();
  return tableLayout(rows,columns,match[1]==='array');
}
function tableSerialize(table){
  const rows=table.occupied.map((row,r)=>{
    const out=[];
    for(let c=0;c<row.length;){const cell=row[c];if(cell.r!==r){out.push('');c++;continue;}
      let text=cell.text;
      if(cell.rowspan>1)text='\\multirow{'+cell.rowspan+'}{*}{'+text+'}';
      if(cell.colspan>1||cell.align!==table.columns[c])text='\\multicolumn{'+cell.colspan+'}{|'+cell.align+'|}{'+text+'}';
      out.push(text);c+=cell.colspan;
    }return out.join(' & ');
  });
  return '\\begin{'+(table.math?'array':'tabular')+'}{|'+table.columns.join('|')+'|} '+rows.join(' \\\\ ')+' \\\\ \\end{'+(table.math?'array':'tabular')+'}';
}
function markdownQuestionTable(source){
  const lines=source.trim().split(/\r?\n/).filter(l=>l.trim());
  function split(line){
    const s=line.trim().replace(/^\|/,''),cells=[];
    let start=0;
    for(let i=0;i<s.length;i++){
      if(s[i]!=='|'||s[i-1]==='\\')continue;
      cells.push(s.slice(start,i));start=i+1;
    }
    if(start<s.length||!cells.length)cells.push(s.slice(start));
    return cells.map(x=>x.trim().replace(/\\\|/g,'|'));
  }
  const rows=lines.map(split);if(rows.length<2)throw Error('Markdown cần hàng tiêu đề và hàng phân cách (---).');
  const sep=rows.splice(1,1)[0];if(!sep.every(x=>/^:?-{3,}:?$/.test(x)))throw Error('Hàng thứ hai phải là hàng phân cách Markdown.');
  const columns=sep.map(x=>x.startsWith(':')&&x.endsWith(':')?'c':x.endsWith(':')?'r':'l');
  const raw=rows.map(row=>row.map(value=>{
    const m=value.match(/^\{((?:(?:colspan|rowspan)=\d+\s*)+)\}\s*/);let cs=1,rs=1;
    if(m){cs=+(m[1].match(/colspan=(\d+)/)?.[1]||1);rs=+(m[1].match(/rowspan=(\d+)/)?.[1]||1);value=value.slice(m[0].length);if(cs<1||rs<1||cs>100||rs>100)throw Error('Kích thước gộp không hợp lệ.');}
    value=value.replace(/\\&|&/g,'\\&').replace(/\*\*([^*]+)\*\*/g,'\\textbf{$1}');
    if(rs>1)value='\\multirow{'+rs+'}{*}{'+value+'}';if(cs>1)value='\\multicolumn{'+cs+'}{|c|}{'+value+'}';return value;
  }));return tableLayout(raw,columns);
}
function tableText(text,renderText){
  // Render common text commands outside math without injecting user HTML.
  const re=/\\(textbf|textit|emph|underline|textnormal|text|hfil|hfill)\b/g;let out='',at=0,m;
  while((m=re.exec(text))){
    const before=text.slice(0,m.index);if(before.lastIndexOf('\\(')>before.lastIndexOf('\\)')||before.lastIndexOf('\\[')>before.lastIndexOf('\\]'))continue;
    if(['hfil','hfill'].includes(m[1])){out+=renderText(text.slice(at,m.index));at=re.lastIndex;continue;}
    let group;try{group=tableGroup(text,re.lastIndex);}catch{continue;}
    const tag={textbf:'strong',textit:'em',emph:'em',underline:'u',textnormal:'span',text:'span'}[m[1]];
    out+=renderText(text.slice(at,m.index))+'<'+tag+'>'+tableText(group[0],renderText)+'</'+tag+'>';at=re.lastIndex=group[1];
  }return out+renderText(text.slice(at));
}
function renderTableHTML(table,renderText){
  const align={l:'left',c:'center',r:'right'};
  return '<span class="question-table-scroll"><table class="question-table"><tbody>'+table.rows.map(row=>'<tr>'+row.map(cell=>{
    const content=table.math&&cell.text?'\\('+cell.text+'\\)':formatQuestionMath(cell.text).replace(/\\&/g,'&');
    return '<td rowspan="'+cell.rowspan+'" colspan="'+cell.colspan+'" style="text-align:'+align[cell.align]+'">'+(table.math?renderText(content):tableText(content,renderText))+'</td>';
  }).join('')+'</tr>').join('')+'</tbody></table></span>';
}
function renderQuestionTables(value,renderText){
  const source=String(value??''),pattern=/\\begin\{(tabular|array)\}[\s\S]*?\\end\{\1\}/g;let html='',offset=0;
  for(const match of source.matchAll(pattern)){
    const before=source.slice(0,match.index);
    if(match[1]==='array'&&(before.lastIndexOf('\\(')>before.lastIndexOf('\\)')||before.lastIndexOf('\\[')>before.lastIndexOf('\\]')))continue;
    let table;try{table=parseQuestionTable(match[0]);}catch{continue;}
    html+=renderText(source.slice(offset,match.index))+renderTableHTML(table,renderText);offset=match.index+match[0].length;
  }return html+renderText(source.slice(offset));
}
function openTableEditor(button){
  const field=button.form.elements[button.dataset.tableField];let start=field.selectionStart,end=field.selectionEnd;
  // A caret within an existing table opens it for editing, not duplicate insertion.
  if(start===end){for(const match of field.value.matchAll(/\\begin\{(tabular|array)\}[\s\S]*?\\end\{\1\}/g)){if(start>match.index&&start<match.index+match[0].length){try{parseQuestionTable(match[0]);start=match.index;end=start+match[0].length;}catch{}break;}}}
  const dialog=document.createElement('dialog');dialog.className='table-editor';dialog.setAttribute('aria-label','Tạo hoặc sửa bảng');
  dialog.innerHTML=`<h2>Tạo hoặc sửa bảng</h2><label>Cách nhập <select name="mode"><option value="grid">Nhập thủ công</option><option value="tex">LaTeX</option><option value="md">Markdown</option></select></label>
  <section class="table-manual"><div class="table-tools"><label>Số cột <input name="cols" type="number" min="1" max="40" value="5"></label><label>Số hàng <input name="rows" type="number" min="1" max="100" value="3"></label><button type="button" name="make">Tạo bảng mới</button></div><p>Chọn ô đầu, sau đó Shift + bấm ô cuối để chọn vùng chữ nhật. Có thể nhập tọa độ bên dưới.</p><div class="table-tools table-range"><label>Hàng đầu <input name="r1" type="number" min="1" value="1"></label><label>Cột đầu <input name="c1" type="number" min="1" value="1"></label><label>Hàng cuối <input name="r2" type="number" min="1" value="1"></label><label>Cột cuối <input name="c2" type="number" min="1" value="1"></label><button type="button" name="merge">Gộp ô</button><button type="button" name="split">Tách ô</button></div><div class="table-grid"></div><small>Dùng $...$ cho công thức; dữ liệu ô đầu được giữ khi gộp.</small></section>
  <label class="table-source" hidden><span class="table-source-label"></span><textarea rows="10" spellcheck="false"></textarea></label><p class="table-md-help" hidden>Markdown mở rộng: <code>{colspan=4} Power capacity</code>, <code>{rowspan=2} State</code>. Bỏ các ô đã gộp ngang; để ô trống ở hàng tiếp theo nếu gộp dọc. Hàng phân cách phải đủ số cột.</p><div class="table-tools"><button type="button" name="preview">Xem trước</button><button type="button" name="insert" class="primary">Chèn / cập nhật bảng</button><button type="button" name="cancel">Hủy</button></div><p role="status" aria-live="polite"></p><div class="table-preview"></div>`;
  document.body.append(dialog);const get=s=>dialog.querySelector(s),mode=get('[name=mode]'),grid=get('.table-grid'),message=get('[role=status]'),source=get('textarea'),preview=get('.table-preview');let table,active=null;
  const escapeCell=s=>s.replace(/\\&|&/g,'\\&');
  function emptyTable(){const r=get('[name=rows]'),c=get('[name=cols]');if(!r.reportValidity()||!c.reportValidity()||!r.value||!c.value)throw Error('Nhập kích thước bảng hợp lệ.');return tableLayout(Array.from({length:r.valueAsNumber},()=>Array(c.valueAsNumber).fill('')),Array(c.valueAsNumber).fill('c'));}
  function range(){const a=['r1','c1','r2','c2'].map(n=>get('[name='+n+']').valueAsNumber-1);if(a.some(n=>!Number.isInteger(n))||a[0]<0||a[1]<0||a[2]<a[0]||a[3]<a[1]||a[2]>=table.rows.length||a[3]>=table.columns.length)throw Error('Vùng chọn không hợp lệ.');return a;}
  function highlight(){let a;try{a=range();}catch{return;}grid.querySelectorAll('td').forEach(td=>{const r=+td.dataset.r,c=+td.dataset.c;td.classList.toggle('table-selected',r<=a[2]&&r+td.rowSpan-1>=a[0]&&c<=a[3]&&c+td.colSpan-1>=a[1]);});}
  function draw(){const el=document.createElement('table');for(const row of table.rows){const tr=el.insertRow();for(const cell of row){const td=tr.insertCell();td.rowSpan=cell.rowspan;td.colSpan=cell.colspan;td.dataset.r=cell.r;td.dataset.c=cell.c;const input=document.createElement('input');input.value=cell.text;input.setAttribute('aria-label',`Hàng ${cell.r+1}, cột ${cell.c+1}`);input.oninput=()=>{cell.text=escapeCell(input.value);};td.append(input);td.addEventListener('click',e=>{if(!e.shiftKey||!active)active=[cell.r,cell.c];const r=Math.min(active[0],cell.r),c=Math.min(active[1],cell.c),rr=Math.max(active[0],cell.r+cell.rowspan-1),cc=Math.max(active[1],cell.c+cell.colspan-1);['r1','c1','r2','c2'].forEach((n,i)=>get('[name='+n+']').value=[r,c,rr,cc][i]+1);highlight();});}}grid.replaceChildren(el);get('[name=rows]').value=table.rows.length;get('[name=cols]').value=table.columns.length;highlight();}
  function rebuild(){table.rows=table.occupied.map((row,r)=>row.filter((cell,c)=>cell.r===r&&cell.c===c));draw();}
  function action(fn){try{fn();message.textContent='';}catch(e){message.textContent=e.message;}}
  get('[name=make]').onclick=()=>action(()=>{if(table?.rows.flat().some(c=>c.text.trim())&&!confirm('Tạo bảng mới sẽ thay thế nội dung bảng hiện tại. Tiếp tục?'))return;table=emptyTable();active=null;draw();});
  for(const n of ['r1','c1','r2','c2'])get('[name='+n+']').oninput=highlight;
  get('[name=merge]').onclick=()=>action(()=>{const [r,c,rr,cc]=range(),cells=new Set();for(let y=r;y<=rr;y++)for(let x=c;x<=cc;x++)cells.add(table.occupied[y][x]);for(const a of cells)if(a.r<r||a.c<c||a.r+a.rowspan-1>rr||a.c+a.colspan-1>cc)throw Error('Chọn trọn ô đã gộp hoặc tách ô trước.');const first=table.occupied[r][c];if([...cells].some(a=>a!==first&&a.text.trim())&&!confirm('Chỉ giữ nội dung ô đầu tiên. Gộp các ô đã chọn?'))return;Object.assign(first,{rowspan:rr-r+1,colspan:cc-c+1});for(let y=r;y<=rr;y++)for(let x=c;x<=cc;x++)table.occupied[y][x]=first;rebuild();});
  get('[name=split]').onclick=()=>action(()=>{const [r,c]=range(),cell=table.occupied[r][c];for(let y=cell.r;y<cell.r+cell.rowspan;y++)for(let x=cell.c;x<cell.c+cell.colspan;x++)table.occupied[y][x]={r:y,c:x,rowspan:1,colspan:1,align:table.columns[x],text:y===cell.r&&x===cell.c?cell.text:''};rebuild();});
  function readSource(which){if(which==='grid')return table;if(which==='md')return markdownQuestionTable(source.value);return parseQuestionTable(source.value.trim().replace(/(^|[^\\])%[^\n]*/g,'$1').trim().replace(/^\\\[([\s\S]*)\\\]$/,'$1').replace(/^\$\$([\s\S]*)\$\$/,'$1').trim());}
  let previous='grid';mode.onchange=()=>{const next=mode.value;try{table=readSource(previous);if(next==='tex')source.value=tableSerialize(table);if(next==='md'){if(table.math||table.rows.flat().some(c=>c.align!==table.columns[c.c]&&!(c.colspan>1&&c.align==='c')))throw Error('Bảng này có định dạng LaTeX riêng; dùng LaTeX hoặc thủ công để giữ nguyên.');source.value=tableMarkdown(table);}if(next==='grid')draw();previous=next;get('.table-manual').hidden=next!=='grid';get('.table-source').hidden=next==='grid';get('.table-md-help').hidden=next!=='md';get('.table-source-label').textContent=next==='md'?'Mã Markdown':'Mã LaTeX';message.textContent='';}catch(e){mode.value=previous;message.textContent=e.message;}};
  get('[name=preview]').onclick=()=>action(()=>{preview.innerHTML=renderTableHTML(readSource(mode.value),renderMediaText);window.MathJax?.typesetPromise?.([preview]).catch(()=>{});});
  get('[name=cancel]').onclick=()=>dialog.close();dialog.onclose=()=>{window.MathJax?.typesetClear?.([preview]);dialog.remove();field.focus();};
  get('[name=insert]').onclick=()=>action(()=>{const text=tableSerialize(readSource(mode.value));parseQuestionTable(text);if(field.maxLength>=0&&field.value.length-end+start+text.length>field.maxLength)throw Error('Bảng vượt giới hạn độ dài của ô soạn thảo.');field.setRangeText(text,start,end,'end');field.dispatchEvent(new Event('input',{bubbles:true}));dialog.close();});
  try{table=parseQuestionTable(field.value.slice(start,end));}catch{table=emptyTable();}draw();dialog.showModal();
}
function tableMarkdown(table){
  const lines=table.occupied.map((row,r)=>{const out=[];for(let c=0;c<row.length;){const cell=row[c];if(cell.r!==r){out.push('');c++;continue;}const attrs=[cell.colspan>1?'colspan='+cell.colspan:'',cell.rowspan>1?'rowspan='+cell.rowspan:''].filter(Boolean).join(' ');out.push((attrs?'{'+attrs+'} ':'')+cell.text.replace(/\|/g,'\\|'));c+=cell.colspan;}return '| '+out.join(' | ')+' |';});lines.splice(1,0,'| '+table.columns.map(c=>({l:':---',c:':---:',r:'---:'}[c])).join(' | ')+' |');return lines.join('\n');
}
