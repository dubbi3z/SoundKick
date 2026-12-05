// SPDX-License-Identifier: GPL-3.0-only
let widget=null;
const origin='http://localhost:4467';
const notify=(event,url)=>parent.postMessage({type:'SOUNDKICK_WIDGET',event,url},origin);
function current(event){widget.getCurrentSound(t=>{if(t?.permalink_url)notify(event,t.permalink_url);});}
addEventListener('message',e=>{
 if(e.source!==parent || e.origin!==origin || e.data?.type!=='SOUNDKICK_CONTROL')return;
 if(e.data.action==='pause')widget?.pause();
 if(e.data.action==='load'){
  try{const u=new URL(e.data.url);if(u.protocol!=='https:'||!['soundcloud.com','www.soundcloud.com'].includes(u.hostname))return;
   if(widget){widget.load(u.href,{auto_play:true,show_user:true,show_artwork:true});return;}
   const frame=document.createElement('iframe');frame.title='SoundCloud';frame.width='100%';frame.height='166';frame.allow='autoplay';frame.referrerPolicy='no-referrer';
   frame.src='https://w.soundcloud.com/player/?'+new URLSearchParams({url:u.href,auto_play:'true',show_user:'true',show_artwork:'true'});
   document.getElementById('slot').replaceChildren(frame);widget=SC.Widget(frame);
   widget.bind(SC.Widget.Events.PLAY,()=>current('playing'));
   widget.bind(SC.Widget.Events.FINISH,()=>current('finished'));
   widget.bind(SC.Widget.Events.ERROR,()=>notify('error',''));
  }catch{notify('error','');}
 }
});
