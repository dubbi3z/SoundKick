// SPDX-License-Identifier: GPL-3.0-only
const $=id=>document.getElementById(id);
async function api(path,body){const {pair}=await chrome.storage.session.get('pair');if(!pair)throw Error('Pair the companion first');
 const r=await fetch('http://localhost:4467'+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${pair}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const d=await r.json();if(!r.ok)throw Error(d.error);return d;}
function on(id,fn){$(id).onclick=()=>Promise.resolve().then(fn).then(v=>{$('status').textContent=typeof v==='string'?v:'Done';}).catch(e=>{$('status').textContent=e.message;});}
on('pairButton',async()=>{const pair=$('pair').value.trim();if(!/^[a-f0-9]{64}$/.test(pair))throw Error('Paste the 64-character terminal pairing key');await chrome.storage.session.set({pair});$('pair').value='';await api('/api/state');return 'Paired';});
on('connect',async()=>{const data={soundcloudToken:$('sc').value,kickToken:$('kick').value,channel:$('channel').value.trim(),broadcaster:Number($('broadcaster').value)};
 try{await api('/api/connect',data);await chrome.storage.local.set({channel:data.channel,broadcaster:data.broadcaster});return 'Connected. Enable requests in the controller.';}finally{$('sc').value='';$('kick').value='';}});
on('open',async()=>{const {pair}=await chrome.storage.session.get('pair');if(!pair)throw Error('Pair first');await chrome.tabs.create({url:'http://localhost:4467/#'+pair});});
on('disconnect',async()=>{await api('/api/disconnect',{});});
on('monitor',async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.url||!/^https:\/\/(www\.)?soundcloud\.com\//.test(tab.url))throw Error('Open a SoundCloud tab first');await chrome.storage.session.set({monitorTabId:tab.id});return 'Monitoring enabled for this tab; reload it if it was open before installation.';});
on('unmonitor',()=>chrome.storage.session.remove('monitorTabId'));
chrome.storage.local.get(['channel','broadcaster']).then(d=>{ $('channel').value=d.channel||'';$('broadcaster').value=d.broadcaster||'';});

on('revoke',async()=>{if(!confirm('Revoke SoundCloud access for the app that issued this token? This cannot be undone without authorizing again.'))return 'Cancelled';await api('/api/revoke-soundcloud',{});return 'SoundCloud access revoked. Disconnect locally to stop the reader.';});
