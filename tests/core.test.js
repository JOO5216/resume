import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchField, matchEntries, formatFieldValue, flattenResume, validateResume} from '../src/core.js';
test('中英文字段对应，避免姓名与学校名称混淆',()=>{
 assert.equal(matchField('姓名'),'姓名');
 assert.equal(matchField('School name'),'学校');
 assert.equal(matchField('Email address'),'邮箱');
 assert.equal(matchField('验证码'),null);
 assert.equal(matchField('紧急联系人姓名'),null);
});
test('重复经历保留每一条，禁止非法简历结构',()=>{
 const r={基本信息:{姓名:'测试'},教育经历:[{学校:'甲'},{学校:'乙'}]};
 assert.equal(flattenResume(r).filter(x=>x.field==='学校').length,2);
 assert.throws(()=>validateResume({基本信息:{姓名:{bad:true}}}));
 assert.throws(()=>validateResume([]));
});

test('英文姓、名和教育字段可对应，毕业时间与工作离职时间分开',()=>{
 assert.equal(matchField('First Name*'),'名');
 assert.equal(matchField('Last Name *'),'姓');
 assert.equal(matchField('Current School Name*'),'学校');
 assert.equal(matchField('Field of Study/Major *'),'专业');
 assert.equal(matchField('Current Academic Degree *'),'学位');
 assert.equal(matchField('Location (City)*'),'居住城市');
 assert.equal(matchField('Internship Start Date (MM/YYYY)*'),null);
 const entries=flattenResume({基本信息:{姓名:'Avery Example'},教育经历:[{结束时间:'2025年6月'}],工作经历:[{结束时间:'2024-01'}]});
 assert.deepEqual(matchEntries({label:'First Name*'},entries),[]);
 const [entry]=matchEntries({label:'Graduation Date (MM/YYYY)*'},entries);
 assert.equal(entry.section,'教育经历');
 assert.equal(formatFieldValue(entry.value,'text','Graduation Date (MM/YYYY)*'),'06/2025');
 assert.equal(formatFieldValue('2024年9月2日','date','日期'),'2024-09-02');
 assert.equal(formatFieldValue('2024年9月2日','month','年月'),'2024-09');
 assert.equal(formatFieldValue('2024年9月','date','日期'),null);
 assert.equal(formatFieldValue('至今','month','结束时间'),null);
});
