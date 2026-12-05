// SPDX-License-Identifier: GPL-3.0-only
chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.type!=='SOUNDKICK_PLAYING'||!sender.tab || !/^https:\/\/(www\.)?soundcloud\.com\//.test(sender.url||''))return;
 (async()=>{
  const {pair,monitorTabId}=await chrome.storage.session.get(['pair','monitorTabId']);
  if(!pair||monitorTabId!==sender.tab.id)return {ok:false};
  const u=new URL(message.url);if(u.protocol!=='https:'||!['soundcloud.com','www.soundcloud.com'].includes(u.hostname))throw Error('Invalid track origin');
  const r=await fetch('http://localhost:4467/api/playing',{method:'POST',headers:{Authorization:`Bearer ${pair}`,'Content-Type':'application/json'},body:JSON.stringify({url:u.href})});
  return {ok:r.ok};
 })().then(reply,()=>reply({ok:false}));return true;
});
chrome.tabs.onRemoved.addListener(async id=>{const {monitorTabId}=await chrome.storage.session.get('monitorTabId');if(id===monitorTabId)await chrome.storage.session.remove('monitorTabId');});
