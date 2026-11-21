// Only extension pages may send commands. DOM work belongs to the selected adapter.
(() => {
 if(globalThis.__resumeCopilot?.version==='0.2.9')return;
 const adapter=globalThis.__resumeAdapters.createAdapter(location.href);
 globalThis.__resumeCopilot={version:'0.2.9',adapter:adapter.name,scan:()=>adapter.scan(),fill:(items,overwrite)=>adapter.fill(items,overwrite===true),ensureRecords:counts=>adapter.ensureRecords(counts)};
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||!sender.url?.startsWith(chrome.runtime.getURL(''))||!msg||typeof msg!=='object')return;
  try{
   if(msg.type==='rc-scan')reply({fields:adapter.scan(),url:location.href,adapter:adapter.name});
   if(msg.type==='rc-fill'){adapter.fill(msg.items,msg.overwrite===true).then(reply).catch(e=>reply({error:e.message}));return true;}
   if(msg.type==='rc-records'){adapter.ensureRecords(msg.counts).then(reply).catch(e=>reply({error:e.message}));return true;}
  }catch(e){reply({error:e.message});}
 });
})();
