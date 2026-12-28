const mediaBucket='studio-question-media';
const mediaPattern=/\[\[hinh:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|svg|webp))(?:~([1-9]\d{0,4})x([1-9]\d{0,4})~([A-Za-z0-9+/=]{0,800}))?\]\]/g;
const pendingMedia=new Map();
function resetMedia(){
  for(const entry of pendingMedia.values())URL.revokeObjectURL(entry.url);
  pendingMedia.clear();
}
function richText(value){
  return formattedText(value);
}
function renderMediaText(value){
  return esc(String(value??'').normalize('NFC')).replace(mediaPattern,(_,name,w,h,label)=>{
    let alt='Hình minh họa toán học';
    if(label)try{alt=new TextDecoder().decode(Uint8Array.from(atob(label),c=>c.charCodeAt(0)));}catch{}
    const size=w?' width="'+w+'" height="'+h+'"':'';
    const url=pendingMedia.get(name)?.url||db?.storage.from(mediaBucket).getPublicUrl(name).data.publicUrl;
    return url?'<img class="inline-math-image" src="'+esc(url)+'" loading="lazy" decoding="async"'+size+' alt="'+esc(alt)+'">':'[Hình minh họa]';
  });
}
const adminGlyphs={
  tikz:'<path d="m4 19 7-15 9 15zM4 19l10-6"/><circle cx="11" cy="4" r="2"/>',
  table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M10 10v10"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.4"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
  preview:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
  note:'<path d="M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h5"/>',
  edit:'<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/>',
  remove:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>'
};
function adminIcon(icon,label,attribute,value,disabled=false){
  return '<button type="button" class="admin-icon icon-btn icon-'+icon+'" '+attribute+'="'+esc(value)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+(disabled?'disabled':'')+'><svg aria-hidden="true" viewBox="0 0 24 24">'+adminGlyphs[icon]+'</svg></button>';
}
function imageButton(name,label){
  return '<span class="field-tools">'+adminIcon('table','Thêm bảng vào '+label,'data-table-field',name)+adminIcon('image','Chèn hình vào '+label,'data-picture',name)+adminIcon('tikz','Chèn TikZ vào '+label,'data-tikz',name)+'</span>';
}
function previewMetadata(q){
  const leaf=catalogLeaves().find(l=>l.id===q.catalog_id);
  const route=q.vietmath?'vietmath':q.track||leaf?.track;
  const fields=[['Lộ trình',trackLabels[route]],['Trạng thái',q.status?statusNames[q.status]:'Chưa lưu'],['Loại câu hỏi',bankTypes[q.type]],['Chương / chủ đề',leaf?.topic||q.topic],['Bài / kỹ năng',q.hsgName||leaf?.name],['Mức độ',q.difficulty]];
  return '<dl class="preview-meta">'+fields.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(value||'Chưa xác định')+'</dd></div>').join('')+'</dl>';
}
function imageMarker({name,width,height,alt}){
  const label=alt?btoa(String.fromCharCode(...new TextEncoder().encode(alt))):'';
  return '[[hinh:'+name+'~'+width+'x'+height+'~'+label+']]';
}
// Keep simple vector diagrams. Render more complex files only in isolated image mode.
function simpleVector(xml){
  if(/<!DOCTYPE|<\?xml-stylesheet/i.test(xml))return null;
  const root=new DOMParser().parseFromString(xml,'image/svg+xml').documentElement;
  if(root.localName!=='svg')return null;
  const tags=new Set('svg g path rect circle ellipse polygon polyline line text tspan title desc'.split(' '));
  const attrs=new Set('xmlns viewBox width height x y x1 x2 y1 y2 cx cy r rx ry d points transform fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray opacity fill-opacity stroke-opacity font-size font-family font-weight text-anchor'.split(' '));
  const clean=document.implementation.createDocument(root.namespaceURI,'svg');
  function copy(src,dst){
    if(src.namespaceURI!=='http://www.w3.org/2000/svg'||!tags.has(src.tagName))return false;
    for(const {name,value} of src.attributes){
      if(!attrs.has(name)||/[\\/()]|url/i.test(value)&&!['xmlns','transform'].includes(name))return false;
      if(name!=='xmlns')dst.setAttribute(name,value);
    }
    for(const child of src.childNodes){
      if(child.nodeType===3)dst.append(child.data);
      if(child.nodeType===1){
        const node=clean.createElementNS(root.namespaceURI,child.tagName);
        if(!copy(child,node))return false;
        dst.append(node);
      }
    }
    return true;
  }
  return copy(root,clean.documentElement)?new Blob([new XMLSerializer().serializeToString(clean)],{type:'image/svg+xml'}):null;
}
async function prepareImage(file,{preserveTikzSvg,lossless=false}={}){
  const type=file.type||({jpeg:'image/jpeg',jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml'})[file.name.split('.').pop().toLowerCase()];
  if(!['image/svg+xml','image/jpeg','image/png','image/webp'].includes(type))throw Error('Chọn ảnh JPEG, PNG, SVG hoặc WebP.');
  if(file.size>15*1024*1024)throw Error('Ảnh đầu vào tối đa 15 MB.');
  const limit=2*1024*1024,svg=type==='image/svg+xml';
  const source=file.type?file:file.slice(0,file.size,type);
  const vector=svg&&source.size<=limit&&(preserveTikzSvg===true?source:preserveTikzSvg===undefined?simpleVector(await source.text()):null);
  const url=URL.createObjectURL(vector||source),image=new Image();
  try{
    image.src=url;
    await image.decode().catch(()=>{throw Error('Không đọc được hình '+file.name);});
    const w=image.naturalWidth,h=image.naturalHeight;
    if(!w||!h||w*h>64000000||Math.max(w,h)>99999)throw Error('Kích thước hình không hợp lệ hoặc quá lớn.');
    if(vector)return {blob:vector,ext:'svg',width:w,height:h};
    const canvas=document.createElement('canvas');
    let scale=Math.min(svg?3:1,(svg?4096:1600)/Math.max(w,h));
    const png=svg||lossless||type==='image/png'&&source.size<=500000;
    for(let i=0;i<6;i++){
      const width=canvas.width=Math.max(1,Math.round(w*scale));
      const height=canvas.height=Math.max(1,Math.round(h*scale));
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,width,height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,png?'image/png':'image/webp',.85));
      if(!blob)break;
      if(blob.size<=limit&&(png||blob.size<=500000||i===5||Math.max(width,height)<=1024))
        return {blob,ext:blob.type==='image/webp'?'webp':'png',width,height};
      scale*=.85;
    }
    throw Error('Không thể nén hình xuống 2 MB. Hãy cắt bớt ảnh.');
  }finally{URL.revokeObjectURL(url);}
}
function promptImageCount(text,legacy){return [...text.matchAll(mediaPattern)].length+Number(Boolean(legacy));}
function retainedImage(form){return form.elements.removeLegacy?.checked?'':editingQuestion?.image||'';}
function pictureOptions(file){
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.innerHTML=`<form method="dialog">
      <h2>Chèn hình</h2><p></p>
      <label>Mô tả cho trình đọc màn hình (tùy chọn)
        <input name="description" maxlength="140" autofocus>
      </label>
      <label><input type="checkbox" name="png"> Giữ nét chữ nhỏ bằng PNG</label>
      <div class="actions"><button value="insert" class="primary">Chèn hình</button><button value="cancel">Hủy</button></div>
    </form>`;
    dialog.querySelector('p').textContent=file.name;
    const fields=dialog.querySelector('form').elements;
    fields.png.parentElement.hidden=file.type==='image/svg+xml';
    dialog.onclose=()=>{
      resolve(dialog.returnValue==='insert'?{alt:fields.description.value.trim(),lossless:fields.png.checked}:null);
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
function mediaDestination(button,name){
  const form=button.form,field=form.elements[name],notice=form.querySelector('#form-feedback');
  const start=field.selectionStart,end=field.selectionEnd,before=field.value,original=editingQuestion;
  return async (files,{preserveTikzSvg,manual=false}={})=>{
    const save=form.querySelector('[type=submit]');
    if(save.disabled)throw new Error('Hãy chờ thao tác lưu hoàn tất.');
    save.disabled=true;
    try{
      const rest=before.slice(0,start)+before.slice(end);
      if(name==='q' && promptImageCount(rest,retainedImage(form))+files.length>3)throw new Error('Đề bài chứa tối đa 3 hình.');
      const entries=[];
      for(const file of files){
        const options=manual?await pictureOptions(file):{};
        if(!options)return;
        const item=await prepareImage(file,{preserveTikzSvg,lossless:options.lossless});
        entries.push({...item,alt:options.alt,name:crypto.randomUUID()+'.'+item.ext});
      }
      if(!form.isConnected||field.value!==before||original!==editingQuestion)throw new Error('Nội dung đã thay đổi. Đặt lại con trỏ rồi chèn hình.');
      const marker=entries.map(imageMarker).join('');
      if(field.maxLength>=0 && rest.length+marker.length>field.maxLength)throw new Error('Nội dung vượt độ dài của trường.');
      for(const {name,blob} of entries)pendingMedia.set(name,{blob,url:URL.createObjectURL(blob),stored:false});
      field.setRangeText(marker,start,end,'end');field.focus();
      notice.textContent='Đã chèn '+entries.length+' hình. Bấm Xem trước để kiểm tra.';
    }finally{save.disabled=false;}
  };
}
function choosePictures(button){
  const insert=mediaDestination(button,button.dataset.picture);
  const input=document.createElement('input');
  input.type='file';input.multiple=true;input.accept='image/jpeg,image/png,image/svg+xml,image/webp,.svg,.webp';
  input.onchange=async()=>{
    if(!input.files.length)return;
    try{await insert(input.files,{manual:true});}catch(e){button.form.querySelector('#form-feedback').textContent=e.message;}
  };
  input.click();
}
async function storeMedia(record){
  const names=new Set([record.q,record.why,...record.choices,...record.statements].flatMap(t=>[...t.matchAll(mediaPattern)].map(m=>m[1])));
  const uploads=[...names].map(name=>[name,pendingMedia.get(name)]);
  for(const [name,entry] of uploads){
    if(!entry||entry.stored)continue;
    const {error}=await db.storage.from(mediaBucket).upload(name,entry.blob,{contentType:entry.blob.type,upsert:false,cacheControl:'31536000'});
    if(error&&error.statusCode!=='409'&&error.statusCode!==409)throw new Error('Chưa tải được hình lên Supabase. Kiểm tra kết nối, dung lượng và migration question-media.sql.');
    entry.stored=true;
  }
}
function fullPreview(q){
  const values=q.type==='mc'?q.choices:q.type==='tf'?q.statements:[];
  const choices=values.map((x,i)=>'<li><b>'+(q.type==='tf'?'abcd'[i]+')':'ABCD'[i]+'.')+'</b> '+richText(x||'Chưa nhập')+'</li>').join('');
  let key=q.answer??'';
  if(q.type==='mc'){const i=q.choices.indexOf(key);key=key&&i>=0?'ABCD'[i]+'. '+key:'';}
  if(q.type==='tf')key=key.map((v,i)=>'abcd'[i]+') '+(v===true?'Đúng':v===false?'Sai':'Chưa chọn')).join(' · ');
  popup('<div class="full-preview"><h2>Xem trước câu hỏi</h2>'+previewMetadata(q)+(q.source?'<p>Nguồn / ID SAT · '+esc(q.source)+'</p>':'')+'<h3>Đề bài</h3><div>'+richText(q.q||'Chưa nhập đề bài.')+'</div>'+(q.image?'<img class="inline-math-image" src="'+esc(q.image)+'" alt="Hình minh họa đề bài">':'')+(choices?'<ol>'+choices+'</ol>':'')+'<h3>Đáp án</h3><div>'+richText(key||'Chưa nhập đáp án.')+'</div><h3>Lời giải</h3><div>'+richText(q.why||'Chưa nhập lời giải.')+'</div></div>');
  if(isAdmin&&q.id&&bank.some(x=>x.id===q.id)){
    const footer=modal.querySelector('form[method=dialog]');
    const action=(label,cls,fn)=>{const b=document.createElement('button');b.type='button';b.dataset.previewAction='';b.className=cls;b.textContent=label;b.onclick=fn;footer.prepend(b);};
    if(q.status==='draft'||q.status==='published')action(q.status==='draft'?'✓ Xuất bản':'◷ Chuyển nháp',q.status==='draft'?'bulk-publish':'bulk-draft',async()=>{if(await patchBankRows([q],{status:q.status==='draft'?'published':'draft'})){const updated=bank.find(x=>x.id===q.id);if(updated)fullPreview(updated);}});
    action('✎ Sửa','',()=>{modal.close();go('edit-question:'+q.id);});
  }

}
function previewEditor(){
  const f=document.querySelector('#question-form'),d=Object.fromEntries(new FormData(f));
  const read=name=>formatQuestionMath(d[name]||'');
  const slots=[0,1,2,3],choices=slots.map(i=>read('option'+i)),statements=slots.map(i=>read('statement'+i));
  const answer=d.type==='mc'?choices[d.correct]:d.type==='short'?d.answer:d.type==='essay'?d.essayAnswer:slots.map(i=>d['truth'+i]==='true'?true:d['truth'+i]==='false'?false:null);
  const prefix=splitSource(read('q'));
  const hsg=d.track==='hsg'&&f.hsgRows?.find(l=>l.id===d.topic);
  fullPreview({track:d.track,catalog_id:d.topic==='existing'?editingQuestion?.catalog_id:d.topic,topic:d.topic==='existing'?editingQuestion?.topic:hsg?.topic,hsgName:hsg?.name,difficulty:hsg?'HSG '+d.difficulty:d.difficulty,type:d.type,source:prefix.source||d.source,q:prefix.q,why:read('why'),choices,statements,answer,image:retainedImage(f)});
}

document.addEventListener('paste',async event=>{
  const field=event.target;
  if(field.form?.id!=='question-form'||!isAdmin||!/^(q|why|option\d+|statement\d+)$/.test(field.name))return;
  const files=Array.from(event.clipboardData?.items||[])
    .filter(item=>item.kind==='file'&&item.type.startsWith('image/'))
    .map(item=>item.getAsFile()).filter(Boolean);
  if(!files.length)return;
  event.preventDefault();
  try{await mediaDestination(field,field.name)(files);}
  catch(error){field.form.querySelector('#form-feedback').textContent=error.message;}
});

const zoomSelector='img.inline-math-image,img.figure,.figure svg,.question-content .question-table-scroll';
function zoomImage(el){
 let d=document.querySelector('#image-zoom');
 if(!d){d=document.createElement('dialog');d.id='image-zoom';d.setAttribute('aria-label','Phóng to hình / bảng');d.innerHTML='<form method="dialog"><button>Đóng</button></form><div class="zoom-scroll"></div><div class="actions"><button type="button" data-zoom-minus aria-label="Thu nhỏ">−</button><output data-zoom-value>100%</output><button type="button" data-zoom-plus aria-label="Phóng to">+</button><button type="button" data-zoom-reset>Vừa khung</button></div>';document.body.append(d);}
 const clone=el.cloneNode(true);clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));clone.removeAttribute('tabindex');
 const host=d.querySelector('.zoom-scroll'),isTable=el.matches('.question-table-scroll');
 host.replaceChildren(clone);let scale=1;
 const width=Math.min(Math.max(el.getBoundingClientRect().width,280),innerWidth*.83),table=clone.querySelector('table');
 function resize(){
  if(isTable){clone.style.width='max-content';if(table)table.style.zoom=String(scale);}
  else{clone.style.width=width*scale+'px';clone.style.maxWidth='none';clone.style.height='auto';}
  d.querySelector('[data-zoom-value]').textContent=Math.round(scale*100)+'%';
 }
 d.querySelector('[data-zoom-minus]').onclick=()=>{scale=Math.max(.5,scale-.25);resize();};
 d.querySelector('[data-zoom-plus]').onclick=()=>{scale=Math.min(5,scale+.25);resize();};
 d.querySelector('[data-zoom-reset]').onclick=()=>{scale=1;resize();host.scrollLeft=0;host.scrollTop=0;};
 resize();d.showModal();
}
document.addEventListener('click',e=>{const el=e.target.closest(zoomSelector);if(el&&!el.closest('#image-zoom'))zoomImage(el);});
document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches(zoomSelector)&&!e.target.closest('#image-zoom')){e.preventDefault();zoomImage(e.target);}});
new MutationObserver(()=>document.querySelectorAll(zoomSelector).forEach(el=>{if(!el.closest('#image-zoom')&&!el.hasAttribute('tabindex')){el.tabIndex=0;el.setAttribute('aria-label',el.matches('.question-table-scroll')?'Phóng to bảng':'Phóng to hình minh họa');}})).observe(document.body,{childList:true,subtree:true});
