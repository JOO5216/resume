import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {installContent} from './helpers.mjs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const page=await browser.newPage();
 await page.setContent(`<form><label>姓名<input id="person"></label><label>普通字段<input name="passport"></label><label>政治面貌<input></label><label>手机号<input id="phone" placeholder="证明电话"></label><button>提交</button></form><div id="shadow"></div>`);
 await page.evaluate(()=>{
  globalThis.listeners=[];globalThis.submitted=0;
  chrome={runtime:{id:'test-id',getURL:path=>'chrome-extension://test-id/'+path,onMessage:{addListener:fn=>listeners.push(fn)}}};
  document.querySelector('form').onsubmit=e=>{e.preventDefault();submitted++;};
  const root=document.querySelector('#shadow').attachShadow({mode:'open'});
  root.innerHTML='<fieldset><legend>紧急联系人</legend><div id="nested"></div></fieldset>';
  root.querySelector('#nested').attachShadow({mode:'open'}).innerHTML='<label>姓名<input></label>';
 });
 await installContent(page);
 assert.deepEqual(await page.evaluate(()=>__resumeCopilot.scan().map(f=>f.label)),['姓名']);
 const id=await page.evaluate(()=>__resumeCopilot.scan()[0].id);
 await page.locator('#person').evaluate(e=>e.name='passport');
 const rejected=await page.evaluate(id=>__resumeCopilot.fill([{id,value:'不可写入'}],true),id);
 assert.match(rejected[0].status,/不可填写/);
 assert.equal(await page.locator('#person').inputValue(),'');
 await page.locator('#person').evaluate(e=>{e.name='';e.type='password';});
 const password=await page.evaluate(id=>__resumeCopilot.fill([{id,value:'不可写入'}],true),id);
 assert.match(password[0].status,/不可填写/);
 // Receiver must not act on messages from content scripts or another extension.
 const messages=await page.evaluate(async()=>{
  const responses=[];const listen=listeners[0];
  listen({type:'rc-scan'},{id:'other',url:'chrome-extension://other/page.html'},r=>responses.push(r));
  listen({type:'rc-scan'},{id:'test-id',url:'https://example.com'},r=>responses.push(r));
  listen({type:'rc-scan'},{id:'test-id',url:'chrome-extension://test-id/src/panel.html'},r=>responses.push(r));
  listen({type:'rc-fill',items:null},{id:'test-id',url:'chrome-extension://test-id/src/panel.html'},r=>responses.push(r));
  await new Promise(resolve=>setTimeout(resolve,0));
  return responses;
 });
 assert.equal(messages.length,2);assert.ok(messages[0].fields);assert.match(messages[1].error,/格式/);
 const adapters=await page.evaluate(()=>{
  const {createAdapter,HuaweiAdapter,TencentAdapter}=__resumeAdapters;
  document.body.innerHTML='<div class="projectExperienceModule"><div class="module-main"><div class="aui-form-item"><span class="aui-form-item__label">项目名称</span><input></div></div></div><div class="info_box"><span class="subtitle">期望工作城市</span><div><input></div></div>';
  return {names:['https://career.huawei.com/cn','https://jobs.tencent.com/','https://join.qq.com/','https://career.huawei.com.evil.test/','https://example.com/'].map(url=>createAdapter(url).name),huawei:new HuaweiAdapter().scan()[0],tencent:new TencentAdapter().scan()[1]};
 });
 assert.deepEqual(adapters.names,['huawei','tencent','tencent','generic','generic']);
 assert.equal(adapters.huawei.label,'项目名称');assert.equal(adapters.huawei.section,'项目经历');assert.equal(adapters.huawei.recordIndex,0);
 assert.equal(adapters.tencent.label,'期望工作城市');
 assert.equal(await page.evaluate(()=>submitted),0);
 console.log('PASS: Adapter 路由、华为/腾讯规则、敏感元数据、跨 Shadow DOM 保护、写入时重检、消息来源与参数校验');
} finally {await browser.close();}
