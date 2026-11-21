import {chromium} from '@playwright/test';
import {mkdtemp,cp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const temp=await mkdtemp(join(tmpdir(),'resume-fill-'));
const extension=join(temp,'extension'),root=fileURLToPath(new URL('../',import.meta.url));
for(const item of ['src','assets','vendor','manifest.json'])await cp(join(root,item),join(extension,item),{recursive:true});
const manifest=JSON.parse(await readFile(join(extension,'manifest.json'),'utf8'));
assert.ok(manifest.optional_host_permissions.includes('<all_urls>'));
// Simulate a user-granted origin only in the test copy. No production permissions are changed.
manifest.host_permissions=['https://career.huawei.com/*'];
await writeFile(join(extension,'manifest.json'),JSON.stringify(manifest));
const context=await chromium.launchPersistentContext(join(temp,'profile'),{channel:'msedge',headless:true,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});
try {
 let worker=context.serviceWorkers()[0];worker??=await context.waitForEvent('serviceworker');
 await context.route('https://career.huawei.com/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><meta charset="utf-8"></head><body><form><div class="aui-form-item"><span class="aui-form-item__label">姓名</span><input id="name"></div><label>邮箱<input id="email" value="existing@example.com"></label><label>政治面貌<input id="political"></label><div class="educationExperienceModule"><div class="module-main"><label>学校<input id="school"></label></div></div><button>提交申请</button></form><script>document.querySelector('form').onsubmit=e=>{e.preventDefault();document.body.dataset.submitted='true';};</script></body></html>`}));
 const site=await context.newPage();await site.goto('https://career.huawei.com/test');
 const panel=await context.newPage();const errors=[];panel.on('pageerror',e=>errors.push(e.message));
 await panel.goto(worker.url().replace('background.js','panel.html'));
 await panel.locator('#editor fieldset').first().waitFor();
 await panel.locator('#import').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({基本信息:{姓名:'测试用户',邮箱:'new@example.com',政治面貌:'测试值'},教育经历:[{学校:'甲大学'}]}))});
 await panel.getByRole('status').filter({hasText:'简历已保存'}).waitFor();
 await site.bringToFront();
 await panel.locator('[data-tab="fill"]').evaluate(e=>e.click());
 await panel.getByRole('status').filter({hasText:'识别到'}).waitFor();
 assert.equal(await panel.locator('#fields .card').count(),3);
 await panel.locator('#apply').evaluate(e=>e.click());
 await panel.getByRole('status').filter({hasText:'填写操作结束'}).waitFor();
 assert.equal(await site.locator('#name').inputValue(),'测试用户');
 assert.equal(await site.locator('#school').inputValue(),'甲大学');
 assert.equal(await site.locator('#email').inputValue(),'existing@example.com');
 assert.equal(await site.locator('#political').inputValue(),'');
 assert.equal(await site.locator('body').getAttribute('data-submitted'),null);
 assert.equal(await panel.evaluate(()=>chrome.storage.local.get('resume').then(r=>r.resume.基本信息.政治面貌)),'测试值');
 assert.deepEqual(errors,[]);
 console.log('PASS: 真扩展侧栏 → 三脚本注入 → 华为 Adapter → 预览选择 → 消息写入；保留已有值及敏感数据，不触发提交（临时副本预授权模拟域名）');
} finally {await context.close();}
