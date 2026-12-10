// Site adapters own scanning, control operations and stale-node state.
(() => {
 const groups=['教育经历','工作经历','实习经历','项目经历'];
 /**
  * Adapter contract: name, scan(), fill(items, overwrite), ensureRecords(counts).
  * Each instance owns its node references and operation lock. Subclasses override
  * labelHint/sectionInfo; they share the same protected write and control logic.
  */
 class GenericAdapter {
  get name(){return 'generic';}
  labelHint(e){return e.closest('.el-form-item,.ant-form-item,.form-group,.form-item')?.querySelector('label,.el-form-item__label,.ant-form-item-label')?.textContent;}
 labelOf(e){
  const root=e.getRootNode();
  const labelled=(e.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent||'').join(' ').trim();
  const own=[...(e.labels||[])].map(l=>{const copy=l.cloneNode(true);copy.querySelectorAll('input,select,textarea,button').forEach(n=>n.remove());return copy.textContent;}).join(' ').trim();
  const nearby=this.labelHint(e);
  let sibling='';
  for(let parent=e.parentElement,depth=0;parent&&depth<5&&!sibling;parent=parent.parentElement,depth++){
   const matches=[...parent.children].filter(child=>!child.contains(e)&&!child.matches('button')&&!child.querySelector('input,textarea,select,button,[role="combobox"]'));
   sibling=matches.map(child=>child.textContent.replace(/[＊*：:]/g,'').trim()).find(s=>s.length>=2&&s.length<=35&&!/^\d+\s*\/\s*\d+$/.test(s)&&!/^(请选择|请输入|删除|添加|保存|清除|查看|请正确填写)/.test(s))||'';
  }
  const placeholder=/^(请选择|请输入|输入|选择)$/.test((e.placeholder||'').trim())?'':e.placeholder;
  return (own||labelled||e.getAttribute('aria-label')||nearby||sibling||placeholder||e.name||e.id||'未命名字段').trim().slice(0,160);
 }
 sectionInfo(e){
  for(let parent=e.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
   const heading=parent.querySelector(':scope > legend,:scope > h1,:scope > h2,:scope > h3,:scope > h4,:scope > .section-title');
   const text=parent.getAttribute('data-section')||heading?.textContent||'';
   const key=groups.find(k=>text.includes(k));
   if(key)return {key,container:parent};
  }
  return {key:'',container:null};
 }
 constructor(){
 const nodes=new Map(); let serial=0;let scannedURL='';let busy=false;
 const blocked={test:text=>globalThis.__resumeSafety.isSensitive(text)};
 const rawLabel=e=>this.labelOf(e);
 const label=e=>e.type==='radio'?(radioLabel(e)||rawLabel(e)):rawLabel(e);
 const sectionInfo=e=>this.sectionInfo(e);
 const protectedField=e=>globalThis.__resumeSafety.isSensitive(label(e),rawLabel(e),e.name,e.id,e.getAttribute('placeholder'),e.getAttribute('autocomplete'))||protectedContext(e);
 const excludedTypes=['hidden','password','file','submit','button','reset','image'];
 function visible(e){
  if(!e.getClientRects().length||getComputedStyle(e).visibility!=='visible')return false;
  for(let ancestor=e;ancestor;ancestor=ancestor.parentElement||ancestor.getRootNode().host){
   if(ancestor.matches('[aria-hidden="true"],[inert]'))return false;
  }
  return true;
 }
 const available=e=>visible(e)&&!e.matches(':disabled,[aria-disabled="true"]')&&!excludedTypes.includes(e.type)&&!protectedField(e);
 function radioLabel(e){
  const group=e.closest('fieldset,[role="radiogroup"]');
  if(!group)return e.name;
  const root=group.getRootNode();
  const title=(group.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent||'').join(' ').trim();
  return title||group.getAttribute('aria-label')||group.querySelector(':scope > legend')?.textContent.trim()||e.name;
 }
 function radioGroup(e){
  if(!e.name)return [e];
  return [...e.getRootNode().querySelectorAll('input[type="radio"]')].filter(option=>option.name===e.name&&option.form===e.form);
 }

 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const clean=s=>String(s??'').replace(/\s+/g,'').trim();
 function roots(root=document){return [root,...[...root.querySelectorAll('*')].filter(e=>e.shadowRoot).flatMap(e=>roots(e.shadowRoot))];}
 const query=selector=>roots().flatMap(root=>[...root.querySelectorAll(selector)]);
 const controls=()=>query('input,textarea,select,[contenteditable="true"],[role="combobox"]').filter(e=>!(e.getAttribute('role')==='combobox'&&!e.matches('input,textarea,select')&&e.querySelector('input')));
 function protectedContext(e){
  for(let parent=e.parentElement||e.getRootNode().host;parent&&parent!==document.body&&parent.tagName!=='FORM';parent=parent.parentElement||parent.getRootNode().host){
   const heading=parent.querySelector(':scope > legend,:scope > h2,:scope > h3,:scope > h4,:scope > .section-title');
   if(heading&&blocked.test(heading.textContent))return true;
   if(parent.matches('[role="group"],[role="radiogroup"],fieldset')){
    const root=parent.getRootNode();
    const titles=(parent.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent);
    if(globalThis.__resumeSafety.isSensitive(parent.getAttribute('aria-label'),...titles))return true;
   }
  }
  return false;
 }
 const wrapper=e=>e.closest('.aui-select,.ant-select,.el-select,.el-cascader,.ant-cascader,.ant-picker,.el-date-editor,.select-shell')||e;
 const custom=e=>!!(e.readOnly||e.getAttribute('role')==='combobox'||wrapper(e)!==e);
 function options(e){
  if(e.type==='radio')return radioGroup(e).filter(available).map(rawLabel);
  if(e.type==='checkbox')return ['是','否'];
  return e.tagName==='SELECT'?[...e.options].filter(o=>!o.matches(':disabled')&&o.value).map(o=>o.text):null;
 }

 function value(e){
  if(e.type==='radio'){
   const selected=radioGroup(e).find(o=>o.checked);
   return selected?rawLabel(selected):'';
  }
  if(e.type==='checkbox')return e.checked?'是':'';
  if(e.tagName==='SELECT'&&e.multiple)return [...e.selectedOptions].map(o=>o.value).join('\n');
  const selected=wrapper(e).querySelector('.ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.select__single-value');

  return selected?.textContent?.trim()||(e.isContentEditable?e.textContent:(e.value??(e.getAttribute('role')==='combobox'?e.textContent:'')))||'';
 }
 function scan(){
  nodes.clear();scannedURL=location.href;
  const records=new Map(),seenRadios=new Set();
  return [...new Set(controls())].filter(e=>{
   if(!available(e))return false;
   if(e.type!=='radio')return true;
   const group=radioGroup(e);
   if(group.some(protectedField)||seenRadios.has(group[0]))return false;
   seenRadios.add(group[0]);return true;
  }).map(e=>{

   const id=String(++serial);const section=sectionInfo(e);
   const row=e.closest('fieldset,[data-record],.education-item,.experience-item,.project-item,.module-main');
   let recordIndex=null;
   if(section.key&&row){
    const list=records.get(section.key)||[];if(!list.includes(row))list.push(row);records.set(section.key,list);recordIndex=list.indexOf(row);
   }
   const name=label(e);
   const field={id,label:name,section:section.key,recordIndex,value:value(e),
    required:!!e.required||e.getAttribute('aria-required')==='true'||/[*＊]\s*$/.test(name),
    custom:custom(e),type:e.type||e.getAttribute('role')||e.tagName.toLowerCase(),options:options(e)};
   nodes.set(id,{element:e,label:field.label,section:field.section});return field;
  });
 }
 function setValue(e,v){
  if(e.isContentEditable)e.textContent=v;
  else{
   const proto=e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
   Object.getOwnPropertyDescriptor(proto,'value').set.call(e,v);
  }
  notify(e);
 }
 function notify(e){
  e.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
  e.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
 }
 const popupSelector='[role="listbox"],[role="tree"],[role="dialog"],.aui-select-dropdown,.el-select-dropdown,.ant-select-dropdown,.el-cascader-panel,.ant-cascader-menus,.el-picker-panel,.ant-picker-dropdown';
 function linkedPanels(e,before){
  const ids=[e,wrapper(e)].flatMap(n=>(`${n.getAttribute('aria-controls')||''} ${n.getAttribute('aria-owns')||''}`).split(/\s+/)).filter(Boolean);
  const linked=[...new Set(ids.map(id=>e.getRootNode().getElementById?.(id)||document.getElementById(id)).filter(n=>n&&visible(n)))];
  if(linked.length)return linked;
  const fresh=query(popupSelector).filter(n=>visible(n)&&!before.has(n));
  // 多个不相关浮层时不选择；嵌套面板合并到外层。
  const top=fresh.filter(n=>!fresh.some(other=>other!==n&&other.contains(n)));
  return top.length===1?top:[];
 }
 function optionNodes(panels){
  const selector='[role="option"],[role="treeitem"],.aui-select-dropdown__item,.el-select-dropdown__item,.ant-select-item-option,.el-cascader-node,.ant-cascader-menu-item';
  return [...new Set(panels.flatMap(p=>[...p.querySelectorAll(selector)]))].filter(n=>visible(n)&&!n.disabled&&n.getAttribute('aria-disabled')!=='true'&&!n.matches('.is-disabled,.ant-select-item-option-disabled,.ant-cascader-menu-item-disabled'));
 }
 function sendKey(e,key){
  const event={key,code:key,bubbles:true,composed:true,cancelable:true};
  e.dispatchEvent(new KeyboardEvent('keydown',event));
  e.dispatchEvent(new KeyboardEvent('keyup',event));
 }
 async function chooseCustom(e,v){
  const before=new Set(query(popupSelector).filter(visible));
  const searchable=e.matches('input:not([readonly])[role="combobox"]')&&
   ['list','both'].includes(e.getAttribute('aria-autocomplete'));
  const searchValue=e.value;
  let changed=false,searched=false;
  function stop(message){
   if(!changed&&searched&&e.value!==searchValue)setValue(e,searchValue);
   sendKey(e,'Escape');
   return (changed?'部分选项已选择，':'')+message;
  }
  e.focus();
  let panels=linkedPanels(e,before);
  if(!panels.length&&e.getAttribute('aria-expanded')!=='true'){
   // React Select opens from control mousedown, while other components use click.
   e.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,composed:true,cancelable:true,button:0,buttons:1}));
   await wait(70);
   panels=linkedPanels(e,before);
   if(!panels.length&&e.getAttribute('aria-expanded')!=='true'){
    e.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,composed:true,cancelable:true,button:0}));
    await wait(50);panels=linkedPanels(e,before);
   }
   if(!panels.length&&e.getAttribute('aria-expanded')!=='true'){
    e.click();await wait(50);panels=linkedPanels(e,before);
   }
   if(!panels.length&&e.getAttribute('aria-expanded')!=='true')sendKey(e,'ArrowDown');
  }
  for(let attempt=0;!panels.length&&attempt<5;attempt++){
   await wait(100);panels=linkedPanels(e,before);
  }
  if(!panels.length&&searchable){
   searched=true;setValue(e,v);
   for(let attempt=0;!panels.length&&attempt<9;attempt++){
    await wait(140);panels=linkedPanels(e,before);
   }
  }
  if(!panels.length)return stop('未识别到关联选项，请手动选择');
  const initialOptions=optionNodes(panels);
  const cascade=wrapper(e).matches('.el-cascader,.ant-cascader')||panels.some(p=>p.matches('[role="tree"],.el-cascader-panel,.ant-cascader-menus'));
  const exact=initialOptions.some(n=>clean(n.textContent)===clean(v));
  const parts=!exact&&cascade?v.split(/\s*\/\s*/).filter(Boolean):[v];
  // Older linked list controls expose a cascade as a sequence of listboxes.
  if(!exact&&!cascade&&v.includes('/')){
   const path=v.split(/\s*\/\s*/).filter(Boolean);
   if(path.length>1&&initialOptions.some(n=>clean(n.textContent)===clean(path[0]))&&e.readOnly)parts.splice(0,1,...path);
  }
  // 支持具有完整 ISO 日期属性的日历；绝不按含糊的“1日”全局点击。
  const date=globalThis.__resumeDates.parseDate(v);
  const calendar=panels.some(p=>p.matches('.el-picker-panel,.ant-picker-dropdown')||p.querySelector('[data-date]'));
  if(date?.month&&calendar&&e.getAttribute('role')!=='combobox'){
   v=[date.year,date.month,date.day].filter(Boolean).join('-');
   const dateNodes=panels.flatMap(p=>[...p.querySelectorAll('[data-date],[title],[aria-label]')]).filter(n=>visible(n)&&!n.disabled&&n.getAttribute('aria-disabled')!=='true'&&[n.getAttribute('data-date'),n.getAttribute('title'),n.getAttribute('aria-label')].includes(v));
   const matches=dateNodes.filter(n=>!dateNodes.some(other=>other!==n&&n.contains(other)));
   if(matches.length!==1)return stop('日历中没有唯一的完整日期，请手动选择');
   if(matches[0].matches('button')&&matches[0].type!=='button')return stop('日期按钮可能提交表单，请手动选择');
   matches[0].click();await wait(150);return clean(value(e))===clean(v)?'已填写（日期已回读）':'日期已点击但未确认生效，请核对';
  }
  for(let i=0;i<parts.length;i++){
   let matches=optionNodes(panels).filter(n=>clean(n.textContent)===clean(parts[i]));
   if(!matches.length&&i===0&&parts.length===1&&e.matches('input')&&!e.readOnly){
    if(!searched){searched=true;setValue(e,parts[i]);}
    await wait(250);
    for(let attempt=0;attempt<30;attempt++){
     panels=linkedPanels(e,before);
     matches=optionNodes(panels).filter(n=>clean(n.textContent)===clean(parts[i]));
     if(matches.length)break;
     await wait(200);
    }
   }
   if(matches.length>1)return stop('发现多个相同选项，请手动选择');
   if(!matches.length){
    const hints=optionNodes(panels).slice(0,3).map(n=>n.textContent.trim()).filter(Boolean);
    return stop(hints.length?'没有完全匹配的选项。可按网页选项填写，例如 '+hints.join('、'):'没有匹配选项，请手动选择');
   }
   if(matches[0].matches('button')&&matches[0].type!=='button')return stop('选项按钮可能提交表单，请手动选择');
   matches[0].click();changed=true;await wait(180);panels=linkedPanels(e,before);
  }
  if(!e.isConnected)return '控件已更新，请核对网页显示的选项';
  return clean(value(e))===clean(v)||clean(value(e))===parts.map(clean).join('')?'已填写（选项已回读）':'选项已点击但回读不一致，请核对';
 }
 function selectOptions(e,v){
  // Multiple native selects accept one exact label or value per line.
  const requested=e.multiple?v.split(/\r?\n/).map(text=>text.trim()).filter(Boolean):[v.trim()];
  const options=[...e.options].filter(o=>!o.matches(':disabled'));
  const matches=requested.map(text=>options.filter(o=>o.text.trim()===text||o.value===text));
  if(!matches.length||matches.some(m=>m.length!==1))return null;
  return matches.map(m=>m[0]);
 }
 async function chooseCheckable(e,v){
  let target=e,checked;
  if(e.type==='radio'){
   const group=radioGroup(e);
   if(group.some(protectedField))return '字段不可填写';
   const matches=group.filter(o=>available(o)&&(clean(rawLabel(o))===clean(v)||(o.hasAttribute('value')&&o.value===v.trim())));
   if(matches.length!==1)return '没有唯一匹配选项，请手动选择';
   [target]=matches;checked=true;
  }else if(/^(是|选中|yes|true|1)$/i.test(v.trim()))checked=true;
  else if(/^(否|取消|no|false|0)$/i.test(v.trim()))checked=false;
  else return '请输入“是”或“否”';
  if(target.checked!==checked)target.click();
  await wait(120);
  return target.isConnected&&target.checked===checked?'已填写（选项已回读）':'页面未接受，或控件已更新，请核对';
 }

 function validationError(e){
  const wrap=e.closest('.el-form-item,.ant-form-item,.form-group');
  const errorId=e.getAttribute('aria-errormessage');
  const error=(errorId&&e.getRootNode().getElementById?.(errorId))||wrap?.querySelector('.el-form-item__error,.ant-form-item-explain-error,[role="alert"]');
  return e.getAttribute('aria-invalid')==='true'||(e.validity&&!e.validity.valid)||!!(error&&visible(error)&&error.textContent.trim());
 }
 async function fill(items,overwrite){
  if(!Array.isArray(items)||items.some(item=>!item||typeof item.id!=='string'||typeof item.value!=='string'))throw Error('填写请求格式错误');
  if(busy)throw Error('正在执行另一项操作');busy=true;
  try{
   const results=[];
   for(const item of items){
    const ref=nodes.get(item.id),e=ref?.element;let status;
    if(location.href!==scannedURL||!e?.isConnected||!visible(e)||label(e)!==ref.label||sectionInfo(e).key!==ref.section)status='页面已变化，请重新识别';
    else if(!available(e))status='字段不可填写';
    else if(!overwrite&&String(value(e)).trim())status='已有内容，跳过';
    else if(typeof item.value!=='string'||!item.value.trim())status='内容为空，跳过';
    else{
     const original=value(e);let v=globalThis.__resumeDates.forControl(item.value,e.type,ref.label);
     try{
      if(v===null)status='日期格式或精度不符合控件要求，请补全日期或在网页选择“至今”';
      else if(e.maxLength>=0&&v.length>e.maxLength)status='超过字数限制，请缩短';
      else if(e.type==='radio'||e.type==='checkbox')status=await chooseCheckable(e,v);
      else if(custom(e))status=await chooseCustom(e,v);
      else{
       if(e.tagName==='SELECT'){
        const selected=selectOptions(e,v);
        if(!selected){results.push({id:item.id,status:'没有唯一匹配选项，请手动选择'});continue;}
        if(e.multiple){
         for(const option of e.options)option.selected=selected.includes(option);
         v=value(e);
        }else v=selected[0].value;

       }
       if(e.multiple&&e.tagName==='SELECT')notify(e);else setValue(e,v);
       e.dispatchEvent(new FocusEvent('blur',{bubbles:true}));await wait(120);
       if(!e.isConnected)status='网页已更新，请核对实际内容后重新识别';
       else if(value(e)!==v){
        if(e.multiple&&e.tagName==='SELECT')status='选项回读不一致，请核对';
        else{setValue(e,original);status='页面未接受，已尝试恢复原值，请核对';}
       }
       else status='已填写（请核对）';
      }
      if(validationError(e))status='网站提示校验错误，请检查该字段';
     }catch{status='控件操作失败，请核对后手动填写';}
    }
    results.push({id:item.id,status});
   }
   return results;
  }finally{busy=false;}
 }
 function recordCount(container,key){
  const anchors={教育经历:/^(学校|学校名称|毕业院校|院校|school|university)$/i,工作经历:/^(公司|公司名称|工作单位|company|employer)$/i,实习经历:/^(公司|公司名称|实习单位|company|employer)$/i,项目经历:/^(项目名称|projectname)$/i};
  return controls().filter(e=>container.contains(e)&&visible(e)&&anchors[key].test(clean(label(e)))).length;
 }
 async function ensureRecords(counts){
  if(!counts||Array.isArray(counts)||typeof counts!=='object')throw Error('经历数量格式错误');
  if(busy)throw Error('正在执行另一项操作');busy=true;
  try{
   const results=[];
   for(const [key,target] of Object.entries(counts)){
    if(!groups.includes(key)||!Number.isInteger(target)||target<1||target>10)continue;
    const candidates=query('button[type="button"],a[role="button"],[role="button"]:not(button)').filter(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&new RegExp(`^[+＋]?\\s*(新增|添加|增加)\\s*(${key}|经历)?\\s*$`).test(e.textContent.trim()));
    const buttons=candidates.filter(e=>sectionInfo(e).key===key);
    if(buttons.length!==1){results.push({section:key,added:0,status:'未找到唯一的安全新增按钮，请手动新增'});continue;}
    let button=buttons[0],container=sectionInfo(button).container;let count=recordCount(container,key),added=0;
    if(!count){results.push({section:key,added:0,status:'无法判断已有条数，请手动新增'});continue;}
    while(count<target){
     button.click();let next=count;
     for(let attempt=0;attempt<10;attempt++){await wait(120);if(!container.isConnected)break;next=recordCount(container,key);if(next>count)break;}
     if(next!==count+1)break;
     count=next;added++;
     if(!button.isConnected)break;
    }
    results.push({section:key,added,status:count>=target?'条目数量已就绪':'新增后未检测到预期条目，已停止，请核对'});
   }
   return results;
  }finally{nodes.clear();busy=false;}
 }
  this.scan=scan;this.fill=fill;this.ensureRecords=ensureRecords;
 }
 }
 class HuaweiAdapter extends GenericAdapter {
  get name(){return 'huawei';}
  labelHint(e){return e.closest('.aui-form-item')?.querySelector('label,.aui-form-item__label')?.textContent||super.labelHint(e);}
  sectionInfo(e){
   const module=e.closest('.educationExperienceModule,.projectExperienceModule,.workExperienceModule,.internshipExperienceModule');
   if(module){const key=module.matches('.educationExperienceModule')?'教育经历':module.matches('.projectExperienceModule')?'项目经历':module.matches('.internshipExperienceModule')?'实习经历':'工作经历';return {key,container:module};}
   return super.sectionInfo(e);
  }
 }
 class TencentAdapter extends GenericAdapter {
  get name(){return 'tencent';}
  labelHint(e){return e.closest('.info_box')?.querySelector(':scope > .subtitle')?.textContent||super.labelHint(e);}
 }
 function createAdapter(url){
  const parsed=new URL(url);
  if(parsed.protocol==='https:'&&parsed.hostname==='career.huawei.com')return new HuaweiAdapter();
  if(parsed.protocol==='https:'&&['jobs.tencent.com','join.qq.com'].includes(parsed.hostname))return new TencentAdapter();
  return new GenericAdapter();
 }
 globalThis.__resumeAdapters=Object.freeze({GenericAdapter,HuaweiAdapter,TencentAdapter,createAdapter});
})();
