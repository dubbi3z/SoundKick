// SPDX-License-Identifier: GPL-3.0-only
// Modified 2026-12-04: JS port of dtmajors/Twitch-Song-Bot parser and queue workflow.
import {randomUUID} from 'node:crypto';
export function parseSongRequestArgs(input) {
  const value = input.trim();
  let parts = value.split(/\s+by\s+/i);
  if (parts.length > 2) parts = [parts[0],parts.slice(1).join(' by ')];
  if (parts.length !== 2) {
    const at = value.indexOf(' - ');
    if(at < 0) return null;
    parts = [value.slice(0,at),value.slice(at+3)];
  }
  const [song,artist] = parts.map(x=>x.trim());
  return song && artist ? {song,artist}:null;
}
export function soundcloudURL(value) {
  let u; try {u=new URL(value);} catch {throw Error('Use an HTTPS SoundCloud track URL');}
  if(u.protocol!=='https:' || !['soundcloud.com','www.soundcloud.com','on.soundcloud.com'].includes(u.hostname) || u.username || u.password || u.port)
    throw Error('Only HTTPS SoundCloud URLs are allowed');
  if(u.pathname==='/' || u.searchParams.has('secret_token') || u.pathname.includes('/s-')) throw Error('Use a public track URL');
  u.hash='';return u.href;
}
export function normalizeTrack(t) {
  if(t.kind !== 'track' && !String(t.urn||'').startsWith('soundcloud:tracks:')) throw Error('This is not a track');
  if(t.access !== 'playable' || t.streamable === false || t.sharing === 'private') throw Error('Track is not publicly playable');
  if(!t.title || !t.permalink_url || !t.urn) throw Error('Track metadata is incomplete');
  if(t.duration > 15*60*1000) throw Error('Track exceeds the 15-minute limit');
  return {urn:t.urn,title:String(t.title).slice(0,200),artist:String(t.metadata_artist || t.user?.username || 'Unknown artist').slice(0,120),url:soundcloudURL(t.permalink_url),duration:t.duration||0};
}
export class Queue {
  constructor(data={}) { this.items=Array.isArray(data.items)?data.items:[];this.enabled=false;this.current=null; }
  view() { return {enabled:this.enabled,current:this.current,items:structuredClone(this.items)}; }
  add(track,user) {
    if(!this.enabled) throw Error('Song requests are disabled');
    const active=this.items.filter(x=>['pending','accepted'].includes(x.status));
    if(active.length>=50) throw Error('The queue is full');
    if(active.filter(x=>x.user_id===user.id).length>=2) throw Error('Maximum two requests per viewer');
    if(active.some(x=>x.track.urn===track.urn)) throw Error('Track is already queued');
    const row={id:randomUUID(),track,user_id:user.id,user:user.name,status:'pending',timestamp:new Date().toISOString()};
    this.items.push(row);return row;
  }
  first(user) {return this.items.find(x=>x.user_id===user && x.status==='pending');}
  remove(user) {const r=this.first(user);if(!r)throw Error('No pending request');this.items=this.items.filter(x=>x.id!==r.id);return r;}
  edit(user,track) {const r=this.first(user);if(!r)throw Error('No pending request');
    if(this.items.some(x=>x.id!==r.id && ['pending','accepted'].includes(x.status)&&x.track.urn===track.urn))throw Error('Track is already queued');
    r.track=track;r.timestamp=new Date().toISOString();return r;}
  moderate(id,action) {
    const r=this.items.find(x=>x.id===id);if(!r)throw Error('Request not found');
    if(!['pending','accepted'].includes(r.status))throw Error('Request is no longer active');
    if(action==='accept') {if(r.status!=='pending')throw Error('Already accepted');r.status='accepted';}
    else if(action==='deny') r.status='denied';else if(action==='remove')this.items=this.items.filter(x=>x.id!==id);else throw Error('Unknown action');
    this.items=this.items.filter(x=>['pending','accepted'].includes(x.status));return r;
  }
  position(user) { const i=this.items.findIndex(x=>x.user_id===user && x.status==='pending');return i<0?null:i+1; }
}
export function normalizeMessage(m) {
  if(!m || typeof m.content!=='string' || m.content.length>1000 || !m.sender?.id || !m.id)return null;
  const content=m.content.trim(); if(!/^!(sr|remove|edit|editrequest|editsong|current|currentsong|pos|position|skip|skipsong)(\s|$)/i.test(content)) return null;
  const split=content.indexOf(' ');
  return {id:String(m.id),user:{id:String(m.sender.id),name:String(m.sender.username||'viewer').replace(/[\r\n]/g,'').slice(0,50)},command:(split<0?content:content.slice(0,split)).toLowerCase(),args:split<0?'':content.slice(split+1).trim()};
}
