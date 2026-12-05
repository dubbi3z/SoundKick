// SPDX-License-Identifier: GPL-3.0-only
import {Queue,normalizeMessage} from './core.js';
export class Engine {
  constructor({data,save=async()=>{},sc,kick}={}){this.q=new Queue(data);this.save=save;this.sc=sc;this.kick=kick;this.tail=Promise.resolve();this.seen=new Map();this.cooldown=new Map();this.lastAnnouncement=null;this.diagnostics={reader:'disconnected',lastError:null};}
  serial(fn){const p=this.tail.then(fn);this.tail=p.catch(()=>{});return p;}
  async persist(){await this.save({items:this.q.items});}
  async resolve(text){if(!this.sc)throw Error('Connect SoundCloud first');return this.sc.find(text);}
  async say(text){if(!this.kick)throw Error('Connect Kick first');await this.kick.say(text);}
  handle(raw){return this.serial(async()=>{
    const m=normalizeMessage(raw);if(!m||this.seen.has(m.id))return;
    this.seen.set(m.id,Date.now());if(this.seen.size>2000)this.seen.delete(this.seen.keys().next().value);
    if(Date.now()-(this.cooldown.get(m.user.id)||0)<10000)return;
    this.cooldown.set(m.user.id,Date.now());if(this.cooldown.size>5000)this.cooldown.delete(this.cooldown.keys().next().value);
    try {
      let text;
      if(m.command==='!sr'){if(!this.q.enabled)throw Error('Song requests are disabled');if(this.q.items.length>=50)throw Error('The queue is full');if(this.q.items.filter(x=>x.user_id===m.user.id).length>=2)throw Error('Maximum two requests per viewer');const r=this.q.add(await this.resolve(m.args),m.user);await this.persist();text=`@${m.user.name}: queued for review: ${r.track.title} — ${r.track.artist}`;}
      else if(['!edit','!editrequest','!editsong'].includes(m.command)){if(!this.q.enabled)throw Error('Song requests are disabled');const r=this.q.edit(m.user.id,await this.resolve(m.args));await this.persist();text=`@${m.user.name}: updated to ${r.track.title}`;}
      else if(['!remove','!skip','!skipsong'].includes(m.command)){this.q.remove(m.user.id);await this.persist();text=`@${m.user.name}: removed your pending request` ;}
      else if(['!pos','!position'].includes(m.command))text=`@${m.user.name}: ${this.q.position(m.user.id)?`position ${this.q.position(m.user.id)}`:'no pending request'}`;
      else if(['!current','!currentsong'].includes(m.command))text=this.q.current?`Now playing: ${this.q.current.title} — ${this.q.current.artist} ${this.q.current.url}`:'No playback detected';
      if(text)await this.say(text);
    } catch(e){this.diagnostics.lastError=e.message;try{await this.say(`@${m.user.name}: ${e.message}`);}catch{}}
  });}
  action(body){return this.serial(async()=>{
    if(body.action==='enable'){if(typeof body.enabled!=='boolean')throw Error('enabled must be boolean');this.q.enabled=body.enabled;}
    else if(['accept','deny','remove'].includes(body.action)){this.q.moderate(body.id,body.action);await this.persist();}
    else if(body.action==='add'){this.q.add(await this.resolve(body.query),{id:'owner',name:'Streamer'});await this.persist();}
    else throw Error('Unknown action');
    return this.q.view();
  });}
  playing(url){return this.serial(async()=>{
    const track=await this.resolve(url);this.q.current=track;
    if(this.lastAnnouncement===track.urn)return this.q.view();
    await this.say(`Now playing: ${track.title} — ${track.artist} ${track.url}`);this.lastAnnouncement=track.urn;
    return this.q.view();
  });}
  completed(url){return this.serial(async()=>{
    if(!this.q.current || this.q.current.url!==url)return;
    this.q.items=this.q.items.filter(x=>!(x.status==='accepted'&&x.track.urn===this.q.current.urn));
    this.q.current=null;this.lastAnnouncement=null;await this.persist();
  });}
}
