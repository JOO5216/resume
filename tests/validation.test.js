import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateResume,validateResumeData,resumeIssues,dateRange,matchField,isSensitiveField} from '../src/core.js';
import {fieldPayload,validateMappings} from '../src/ai.js';

test('邮箱和电话校验允许国际号码，拒绝错误格式',()=>{
 assert.doesNotThrow(()=>validateResumeData({基本信息:{邮箱:'test@example.com',手机号:'+86 (138) 0013-8000'}}));
 assert.throws(()=>validateResumeData({基本信息:{邮箱:'a@',手机号:'abc'}}),/邮箱.*手机号/);
 assert.throws(()=>validateResumeData({基本信息:{手机号:'-------'}}),/手机号/);
});
test('日期保留原格式，兼容年月日、斜线、中文和至今',()=>{
 for(const value of ['2024','2024-9','2024/09','2024.09.01','2024年9月1日','2024-02-29'])assert.ok(dateRange(value),value);
 for(const value of ['2023-02-29','2024-13','2024-04-31','0000','2024-01-00'])assert.equal(dateRange(value),undefined,value);
 assert.equal(dateRange('至今'),undefined);
 assert.equal(dateRange('至今',true).min,Infinity);
 assert.doesNotThrow(()=>validateResumeData({实习经历:[{公司:'测试公司',开始时间:'2024年9月',结束时间:'至今'}]}));
});
test('所有重复经历检查时间倒序，部分日期不制造假冲突',()=>{
 for(const section of ['教育经历','工作经历','实习经历','项目经历'])assert.throws(()=>validateResumeData({[section]:[{开始时间:'2025-09',结束时间:'2024-06'}]}),/晚于/);
 assert.doesNotThrow(()=>validateResumeData({教育经历:[{开始时间:'2024-09',结束时间:'2024'}]}));
});
test('同名同起始日期重复经历被拦截，分区和不同日期不混淆',()=>{
 assert.match(resumeIssues({教育经历:[{学校:'甲大学',开始时间:'2024/9'},{学校:'甲大学',开始时间:'2024-09'}]}).join(),/重复/);
 assert.doesNotThrow(()=>validateResumeData({教育经历:[{学校:'甲大学',开始时间:'2020-09'},{学校:'甲大学',开始时间:'2024-09'}]}));
 assert.doesNotThrow(()=>validateResumeData({工作经历:[{公司:'甲公司',职位:'开发',开始时间:'2024-09'},{公司:'甲公司',职位:'研究',开始时间:'2024-09'}]}));
});
test('旧 JSON 仍可读取，原型属性与非有限数字不能混入结构',()=>{
 assert.doesNotThrow(()=>validateResumeData({基本信息:{姓名:'测试'},教育经历:[]}));
 assert.throws(()=>validateResume(JSON.parse('{"基本信息":{},"__proto__":{}}')));
 assert.throws(()=>validateResume({基本信息:{手机号:NaN}}));
});
test('敏感字段规则中英共享，正常入学入职日期不被误挡',()=>{
 for(const label of ['政治面貌','籍贯','期望薪资','身份证号码','证明人姓名','紧急联系人','同意隐私协议','passport','salary']){
  assert.equal(matchField(label),null,label);assert.equal(isSensitiveField(label),true,label);
 }
 assert.equal(matchField('入职时间'),'开始时间');
 assert.equal(isSensitiveField('姓名','national_id'),true);
});
test('AI 输入和输出均拦截敏感字段与敏感来源',()=>{
 const fields=[{id:'a',label:'政治面貌'},{id:'b',label:'姓名'}];
 const entries=[{id:'x',field:'政治面貌',value:'不应发送'},{id:'y',field:'姓名',value:'测试'}];
 const payload=fieldPayload(fields,entries);
 assert.equal(JSON.stringify(payload).includes('政治面貌'),false);
 assert.deepEqual(payload.fields[0].allowedEntryIds,['y']);
 assert.throws(()=>validateMappings({mappings:[{fieldId:'a',entryId:'y',confidence:1}]},fields,entries),/敏感/);
 assert.throws(()=>validateMappings({mappings:[{fieldId:'b',entryId:'x',confidence:1}]},fields,entries),/敏感/);
});
