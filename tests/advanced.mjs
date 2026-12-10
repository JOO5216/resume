import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {installContent} from './helpers.mjs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 await page.route('https://career.huawei.com/**',route=>route.fulfill({body:'<!doctype html><html></html>',contentType:'text/html'}));
 await page.goto('https://career.huawei.com/test');
 await page.setContent(`<form><section><h2>教育经历</h2><fieldset><label>学校<input></label><label>开始时间<input type="month"></label></fieldset><button type="button" id="add">新增教育经历</button></section><label>学历<input id="degree" role="combobox" aria-controls="degree-options" readonly></label><ul id="degree-options" role="listbox" hidden><li role="option">本科</li><li role="option">硕士</li></ul><label>城市<input id="city" role="combobox" aria-controls="cities" readonly></label><ul id="cities" role="listbox" hidden><li role="option">浙江省</li></ul><label>搜索学校<input id="search-school" role="combobox" aria-controls="school-options"></label><ul id="school-options" role="listbox" hidden></ul><label>日期<input id="date" readonly aria-controls="calendar"></label><div id="calendar" role="dialog" hidden><button type="button" data-date="2027-06-01">1</button></div><fieldset><legend>紧急联系人</legend><label>姓名<input id="emergency"></label></fieldset><label>验证码<input></label><button>提交申请</button></form>`);
 await page.evaluate(()=>{
  globalThis.chrome={runtime:{onMessage:{addListener(){}}}};globalThis.submits=0;document.querySelector('form').onsubmit=e=>{e.preventDefault();globalThis.submits++;};
  document.querySelector('#add').onclick=()=>{const row=document.querySelector('fieldset').cloneNode(true);row.querySelectorAll('input').forEach(e=>e.value='');document.querySelector('#add').before(row);};
  document.querySelector('#degree').onclick=()=>document.querySelector('#degree-options').hidden=false;
  document.querySelector('#degree-options').onclick=e=>{document.querySelector('#degree').value=e.target.textContent;document.querySelector('#degree-options').hidden=true;};
  document.querySelector('#city').onclick=()=>document.querySelector('#cities').hidden=false;
  document.querySelector('#cities').onclick=e=>{if(e.target.textContent==='浙江省'){document.querySelector('#cities').innerHTML='<li role="option">杭州市</li>';}else{document.querySelector('#city').value='浙江省 / 杭州市';document.querySelector('#cities').hidden=true;}};
  document.querySelector('#search-school').onclick=()=>document.querySelector('#school-options').hidden=false;
  document.querySelector('#search-school').oninput=()=>{document.querySelector('#school-options').innerHTML='<li role="option">示例大学</li>';};
  document.querySelector('#school-options').onclick=e=>{document.querySelector('#search-school').value=e.target.textContent;document.querySelector('#school-options').hidden=true;};
  document.querySelector('#date').onclick=()=>document.querySelector('#calendar').hidden=false;
  document.querySelector('#calendar button').onclick=()=>{document.querySelector('#date').value='2027-06-01';document.querySelector('#calendar').hidden=true;};
 });
 await installContent(page);
 const added=await page.evaluate(()=>globalThis.__resumeCopilot.ensureRecords({教育经历:2}));
 assert.equal(added[0].added,1);
 let fields=await page.evaluate(()=>globalThis.__resumeCopilot.scan());
 assert.equal(fields.filter(f=>f.label==='学校')[1].recordIndex,1);
 assert.equal(fields.some(f=>f.label==='验证码'),false);assert.equal(fields.some(f=>f.label==='姓名'),false);
 const items=fields.filter(f=>['学校','开始时间','学历','城市','日期','搜索学校'].includes(f.label)).map(f=>({id:f.id,value:f.label==='学校'?['甲大学','乙大学'][f.recordIndex]:f.label==='开始时间'?'2023-09':f.label==='学历'?'硕士':f.label==='城市'?'浙江省 / 杭州市':f.label==='搜索学校'?'示例大学':'2027-06-01'}));
 const results=await page.evaluate(items=>globalThis.__resumeCopilot.fill(items,false),items);
 assert.ok(results.every(r=>r.status.includes('已填写')),JSON.stringify(results));
 assert.deepEqual(await page.locator('section fieldset input:not([type])').evaluateAll(es=>es.map(e=>e.value)),['甲大学','乙大学']);
 assert.equal(await page.locator('#city').inputValue(),'浙江省 / 杭州市');
 assert.equal(await page.evaluate(()=>globalThis.submits),0);
 // 重复选项必须保留原值，不擅自选第一个。
 await page.evaluate(()=>{document.querySelector('#degree').value='';document.querySelector('#degree-options').innerHTML='<li role="option">硕士</li><li role="option">硕士</li>';});
 fields=await page.evaluate(()=>globalThis.__resumeCopilot.scan());
 const ambiguous=await page.evaluate(id=>globalThis.__resumeCopilot.fill([{id,value:'硕士'}],false),fields.find(f=>f.label==='学历').id);
 assert.match(ambiguous[0].status,/唯一|多个/);assert.equal(await page.locator('#degree').inputValue(),'');
 await page.setContent('<div class="module-container projectExperienceModule"><div class="module-main"><div class="aui-form-item"><label class="aui-form-item__label">项目名称</label><div class="aui-form-item__content"><input placeholder="请输入"></div></div></div><div class="module-main"><div class="aui-form-item"><label class="aui-form-item__label">项目名称</label><div class="aui-form-item__content"><input placeholder="请输入"></div></div></div></div>');
 const huawei=await page.evaluate(()=>globalThis.__resumeCopilot.scan());
 assert.deepEqual(huawei.map(f=>[f.label,f.section,f.recordIndex]),[['项目名称','项目经历',0],['项目名称','项目经历',1]]);
 await page.setContent(`<form>
  <label for="school">Current School Name*</label><div class="select-shell"><input id="school" role="combobox" aria-expanded="false"><input aria-hidden="true" tabindex="-1" required aria-label="Current School Name"></div>
  <label>专业<input id="major" role="combobox"></label>
  <label>搜索城市<input id="city-search" role="combobox" aria-autocomplete="list"></label>
  <label>出生日期<input type="date" id="dob"></label><label>开始时间<input type="month" id="start"></label>
  <fieldset><legend>性别</legend><label>男<input type="radio" name="gender" value="male" disabled></label><label>女<input type="radio" name="gender" value="female"></label></fieldset>
  <label>在读<input type="checkbox" id="student"></label>
  <fieldset aria-label="Privacy Policy"><label>Acknowledge<input type="checkbox" id="consent"></label></fieldset>
  <label>语言<select multiple id="languages"><option value="zh">中文</option><option value="en">英文</option></select></label>
 </form>`);
 await page.evaluate(()=>{
  const school=document.querySelector('#school');
  const city=document.querySelector('#city-search');
  const major=document.querySelector('#major');
  major.addEventListener('keyup',event=>{
   if(event.key!=='ArrowDown')return;
   const menu=document.createElement('div');menu.id='major-popup';menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">Data Science</div>';
   menu.onclick=()=>{major.value='Data Science';menu.remove();};
   major.setAttribute('aria-controls',menu.id);document.body.append(menu);
  });
  city.addEventListener('input',()=>{
   if(city.value!=='London')return;
   const menu=document.createElement('div');menu.id='city-popup';menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">London</div>';
   menu.onclick=()=>{city.setAttribute('data-selected','London');menu.remove();};
   city.setAttribute('aria-controls',menu.id);document.body.append(menu);
  });
  school.parentElement.addEventListener('mousedown',()=>{
   const menu=document.createElement('div');menu.id='school-popup';menu.setAttribute('role','listbox');menu.innerHTML='<div role="option">42 Paris</div>';
   menu.onclick=()=>{
    const selected=document.createElement('span');selected.className='select__single-value';selected.textContent='42 Paris';
    school.before(selected);school.setAttribute('aria-expanded','false');menu.remove();
   };
   document.body.append(menu);school.setAttribute('aria-expanded','true');school.setAttribute('aria-controls',menu.id);
  },{once:true});
 });
 const modern=await page.evaluate(()=>globalThis.__resumeCopilot.scan());
 assert.equal(modern.filter(f=>f.label.includes('Current School Name')).length,1);
 assert.equal(modern.some(f=>f.label.includes('Acknowledge')),false);
 const values={'Current School Name*':'42 Paris','专业':'Data Science','搜索城市':'London','出生日期':'2002年1月2日','开始时间':'2021年9月','性别':'女','在读':'是','语言':'中文\n英文'};
 const changed=await page.evaluate(items=>globalThis.__resumeCopilot.fill(items,false),modern.map(f=>({id:f.id,value:values[f.label]})));
 assert.ok(changed.every(r=>r.status.startsWith('已填写')),JSON.stringify(changed));
 const selected=await page.evaluate(()=>({
  school:document.querySelector('.select__single-value').textContent,city:document.querySelector('#city-search').dataset.selected,major:document.querySelector('#major').value,
  dob:document.querySelector('#dob').value,start:document.querySelector('#start').value,
  gender:document.querySelector('input[name="gender"]:checked').value,
  student:document.querySelector('#student').checked,consent:document.querySelector('#consent').checked,
  languages:[...document.querySelector('#languages').selectedOptions].map(o=>o.value)
 }));
 assert.deepEqual(selected,{school:'42 Paris',city:'London',major:'Data Science',dob:'2002-01-02',start:'2021-09',gender:'female',student:true,consent:false,languages:['zh','en']});
 const repeated=await page.evaluate(()=>globalThis.__resumeCopilot.scan());
 assert.equal(repeated.find(f=>f.label==='Current School Name*').value,'42 Paris');
 const protectedChoice=await page.evaluate(id=>globalThis.__resumeCopilot.fill([{id,value:'Other'}],false),repeated.find(f=>f.label==='Current School Name*').id);
 assert.equal(protectedChoice[0].status,'已有内容，跳过');
 console.log('PASS: 新增经历、重复行索引、搜索/只读下拉、级联选项、日期选择、验证码排除、歧义停止、不提交');
}finally{await browser.close();}
