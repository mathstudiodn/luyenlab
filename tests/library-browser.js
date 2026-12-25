const assert=require('node:assert/strict');
module.exports=async function checkLibrary(page){
  await page.evaluate(async()=>{
    window.realStudentRpc=studentRpc;
    studentRpc=async(name,args)=>{
      if(name==='studio_delete_paper'){window.removed=args.p_id;return true;}
      if(name==='studio_exam_library'){
        if(window.removed)return [];
        const start='2026-01-01T09:00:00Z',end='2026-01-01T09:30:00Z';
        if(args.p_action==='list')return [{id:'demo',title:'Đề số 1',kind:'practice',parts:1,count_per_part:1,minutes:45,results:[{name:'An',started:start,submitted:end,points:.5,scored:1,minutes:45}]}];
        if(args.p_action==='batch')return {title:'Đề số 1',track:'vn',questions:wsDraft,settings:{student:['a1'],minutes:45}};
        if(args.p_action==='edit'){window.editResult=args;return 1;}
      }
      return realStudentRpc(name,args);
    };
    showAdminView('examstudio');wsDraftTrack='vn';wsDraftLanguage='vi';wsSavedId=null;
    wsDraft=[{id:'question',q:'Tính 1 + 1',type:'mc',choices:['1','2'],answer:'2',topic:'Đại số',difficulty:'Easy'}];
    await renderDraft(document.querySelector('#ws-exam-result'));
  });
  const form=page.locator('#ws-assign');
  assert.match(await page.locator('#ws-draft-list .key-yes').innerText(),/2/);
  assert.ok(await page.locator('#ws-draft-list [data-draft-replace]').isVisible());
  await page.evaluate(()=>{
    window.libraryBank=bank;
    bank=[{...wsDraft[0],id:'replacement',status:'published',q:'Tính 1 + 2',choices:['2','3'],answer:'3'}];
    const f=document.querySelector('#ws-assign');
    f.timedPlan={sections:[{questions:wsDraft.slice()}],hard:wsDraft.slice()};
  });
  await page.locator('#ws-draft-list [data-draft-replace]').click();
  assert.match(await page.locator('#ws-draft-list .key-yes').innerText(),/3/);
  assert.deepEqual(await page.evaluate(()=>{
    const f=document.querySelector('#ws-assign'),plan=f.timedPlan;
    delete f.timedPlan;bank=window.libraryBank;delete window.libraryBank;
    return [wsDraft[0].id,plan.sections[0].questions[0].id,plan.hard[0].id];
  }),Array(3).fill('replacement'));
  for(const box of await form.locator('.recipient').all()){
    const input=box.locator('.pick-list input').first();
    assert.ok((await input.boundingBox()).x-(await box.boundingBox()).x<40);
    await input.click();assert.ok(await input.isChecked());await input.click();assert.ok(!await input.isChecked());
    await input.click();await box.locator('[data-clear]').click();assert.ok(!await input.isChecked());
  }
  assert.equal(await form.locator('[data-v8-group]').count(),0);
  assert.ok((await form.locator('[name=shuffle]').boundingBox()).width<=20);
  await page.evaluate(()=>showAdminView('assigned'));
  const saved=page.locator('#ws-assigned');
  await saved.locator('[data-paper]').waitFor();
  await saved.locator('summary').click();
  assert.match(await saved.innerText(),/30 phút 0 giây/);
  assert.match(await saved.innerText(),/0.5 \/ 1/);
  assert.ok(await saved.locator('[data-delete-paper]').isVisible());
  await page.evaluate(()=>{
    window.originalQuery=v73Query;
    v73Query=async()=>[{id:'room',name:'11B2'}];
    const previous=studentRpc;
    studentRpc=async(name,args)=>{
      if(name!=='studio_class_gradebook')return previous(name,args);
      if(args.p_batch)return ['room'];
      if(args.p_task)return {questions:wsDraft,answers:{0:'1'},grades:{0:{score:0}}};
      const task={batch:'demo',title:'KTTX 1',track:'vn',id:'a',student:'1',submitted:'2026-01-01',total:1,points:0,scored:1};
      return {students:['1','2','3'].map(id=>({id,name:'An'})),tasks:[task,{...task,id:'b',student:'2',scored:0},{...task,batch:'second',title:'KTTX 2',submitted:null}]};
    };
  });
  await saved.locator('[data-view-grades]').click();
  const book=page.locator('.gradebook');
  await book.locator('tbody button').first().waitFor();
  assert.equal(await book.locator('[name=batch]').inputValue(),'demo');
  assert.equal(await book.locator('tbody tr').count(),3);
  assert.match(await book.innerText(),/0 \/ 1 · 0%/);
  assert.match(await book.innerText(),/Chờ chấm/);
  assert.match(await book.innerText(),/Không giao/);
  await book.locator('tbody button').first().click();
  await book.locator('[data-inspect]').first().waitFor();
  await book.locator('[name=batch]').selectOption('second');
  assert.match(await book.innerText(),/Chưa làm/);
  await page.evaluate(()=>{v73Query=window.originalQuery;showAdminView('assigned');});
  await saved.locator('[data-paper]').click();
  await form.locator('.pick-list input').first().waitFor();
  assert.ok(await form.locator('.pick-list input').first().isChecked());
  assert.ok(await form.locator('[data-delete-paper]').isVisible());
  assert.match(await page.locator('#ws-draft-list').innerText(),/Tính 1/);
  await form.locator('[name=minutes]').fill('60');
  page.once('dialog',d=>d.accept());
  await form.locator('button.primary').click();
  await page.waitForFunction(()=>window.editResult?.p_data.minutes===60);
  await page.evaluate(()=>showAdminView('assigned'));
  page.once('dialog',d=>d.accept());
  await saved.locator('[data-delete-paper]').click();
  await page.waitForFunction(()=>window.removed==='demo');
  await page.evaluate(()=>{studentRpc=window.realStudentRpc;delete window.realStudentRpc;});
  console.log('PASS recipients, compact checkboxes, results, edit and save');
};
