// Shared by the resume validator and the injected form adapter.
(() => {
 function parseDate(value) {
  const text=String(value??'').trim();
  const normalized=text.replace(/年/g,'-').replace(/月/g,'-').replace(/日/g,'').replace(/[/.]/g,'-').replace(/-$/,'');
  const match=normalized.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  const monthFirst=text.match(/^(\d{1,2})\/(\d{4})$/);
  const [year,month,day]=match?match.slice(1):monthFirst?[monthFirst[2],monthFirst[1]]:[];
  if(!year)return null;
  const y=Number(year),m=Number(month??1),d=Number(day??1);
  const daysInMonth=[31,y%4===0&&(y%100!==0||y%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  if(y<1||m<1||m>12||d<1||d>daysInMonth[m-1])return null;
  return {year,month:month?.padStart(2,'0'),day:day?.padStart(2,'0'),daysInMonth};
 }
 function dateRange(value,ongoing=false) {
  const text=String(value??'').trim();
  if(!text)return null;
  if(ongoing&&/^(至今|现在|在读|在职|present|current|now)$/i.test(text))return {min:Infinity,max:Infinity};
  const date=parseDate(text);
  if(!date)return undefined;
  const {year,month,day,daysInMonth}=date;
  const endMonth=Number(month??12);
  return {min:Number(year)*10000+Number(month??1)*100+Number(day??1),
   max:Number(year)*10000+endMonth*100+Number(day??daysInMonth[endMonth-1])};
 }
 function forControl(value,type,label) {
  const monthFirst=/\bMM\s*\/\s*YYYY\b/i.test(label);
  if(!monthFirst&&type!=='date'&&type!=='month')return value;
  const date=parseDate(value);
  if(!date?.month||(type==='date'&&!date.day))return null;
  const {year,month,day}=date;
  if(type==='date')return `${year}-${month}-${day}`;
  if(type==='month')return `${year}-${month}`;
  return `${month}/${year}`;
 }
 globalThis.__resumeDates=Object.freeze({dateRange,forControl,parseDate});
})();
