// SPDX-License-Identifier: GPL-3.0-only
// Best-effort website integration, not an official now-playing API.
let last='',busy=false;
setInterval(async()=>{
 if(busy || !document.querySelector('.playControl.playing'))return;
 const link=document.querySelector('.playbackSoundBadge__titleLink');
 if(!link?.href || link.href===last)return;
 busy=true;
 try{const r=await chrome.runtime.sendMessage({type:'SOUNDKICK_PLAYING',url:link.href});if(r?.ok)last=link.href;}catch{}finally{busy=false;}
},5000);
