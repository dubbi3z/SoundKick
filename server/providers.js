// SPDX-License-Identifier: GPL-3.0-only
import {request,ApiError} from './http-client.js';
import {TokenSession,environmentCredentials} from './tokens.js';
import {normalizeTrack,soundcloudURL,parseSongRequestArgs} from './core.js';
export class SoundCloud {
  constructor(token,opts={}) {this.request=opts.request||request;this.session=new TokenSession('SoundCloud',token,{...environmentCredentials('SoundCloud'),...opts.credentials,transport:this.request});}
  async get(path) {
    const u=new URL(path,'https://api.soundcloud.com');
    if(u.origin!=='https://api.soundcloud.com')throw Error('Invalid API host');
    return this.session.send(u.href,{provider:'SoundCloud',headers:{Accept:'application/json'}},this.request);
  }
  async find(input) {
    if(typeof input!=='string'||input.length<3||input.length>500)throw Error('Request must contain 3–500 characters');
    if(/^https?:/i.test(input)) {
      const url=soundcloudURL(input);
      // /resolve can issue 302. Follow only same-provider redirects, never forward OAuth elsewhere.
      let u=new URL('/resolve','https://api.soundcloud.com');u.searchParams.set('url',url);
      const t=await this.resolve(u);return normalizeTrack(t);
    }
    const parsed=parseSongRequestArgs(input);
    const query=parsed?`${parsed.song} ${parsed.artist}`:input;
    const p=new URLSearchParams({q:query,access:'playable',limit:'5',linked_partitioning:'true'});
    const r=await this.get(`/tracks?${p}`);
    const tracks=Array.isArray(r)?r:r.collection;
    if(!tracks?.length)throw Error('No playable tracks found');
    return normalizeTrack(tracks[0]);
  }
  async resolve(u,refreshed=false) {
    for(let n=0;n<4;n++) {
      const r=await fetch(u,{headers:{Authorization:`OAuth ${this.session.access}`,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000)});
      if([301,302,303,307,308].includes(r.status)) {
        const next=new URL(r.headers.get('location'),u);
        if(next.origin!=='https://api.soundcloud.com')throw Error('Unsafe resolve redirect');u=next;continue;
      }
      if(r.status===401&&!refreshed){await this.session.refresh();return this.resolve(u,true);}
      if(!r.ok)throw new ApiError('SoundCloud',r.status);return r.json();
    }
    throw Error('Too many resolve redirects');
  }
  async disconnect(){await this.session.send('https://api.soundcloud.com/disconnect',{provider:'SoundCloud',read:false,method:'POST'},this.request);this.session.clear();}
}
export class Kick {
  constructor(token,broadcaster,opts={}){this.broadcaster=broadcaster;this.request=opts.request||request;this.session=new TokenSession('Kick',token,{...environmentCredentials('Kick'),...opts.credentials,transport:this.request});this.last=0;}
  async validate(channel) {
    const auth={Accept:'application/json'};
    const info=await this.session.send('https://id.kick.com/oauth/token/introspect',{provider:'Kick',method:'POST',headers:auth},this.request);
    const d=info.data;
    if(!d?.active || d.token_type!=='user' || !String(d.scope).split(' ').includes('chat:write'))throw Error('Kick requires a user OAuth token with chat:write');
    const r=await this.session.send(`https://api.kick.com/public/v1/channels?slug=${encodeURIComponent(channel)}`,{provider:'Kick',headers:auth},this.request);
    if(!r.data?.length||r.data[0].broadcaster_user_id!==this.broadcaster)throw Error('Broadcaster ID does not match the channel');
    return true;
  }
  async say(content) {
    if(Date.now()-this.last<1200)throw Error('Chat output cooldown; message not sent');
    this.last=Date.now();
    return this.session.send('https://api.kick.com/public/v1/chat',{provider:'Kick',read:false,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({broadcaster_user_id:this.broadcaster,type:'user',content:String(content).replace(/[\r\n]/g,' ').slice(0,500)})},this.request);
  }
}
