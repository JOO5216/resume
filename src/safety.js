// Shared by ES modules and injected classic scripts; never contains resume values.
(() => {
  const sensitive = /政治|婚姻|薪资|调剂|偏好|出差|加班|服从|亲属|竞业|offer|身份证|证件|户籍|籍贯|声明|协议|同意|授权|隐私|验证码|密码|证明人|证明电话|推荐人|联系人|紧急|父亲|母亲|配偶|password|captcha|consent|privacy.?policy|terms.?of.?service|terms.?and.?conditions|acknowledge.?&.?confirm|salary|passport|national.?id|id.?card|id.?number|political|marital|referr|emergency/i;
  globalThis.__resumeSafety = Object.freeze({
    isSensitive: (...hints) => hints.some(hint => sensitive.test(String(hint ?? '')))
  });
})();
