import test from 'node:test';import assert from 'node:assert/strict';import {Engine} from '../server/engine.js';
const track={urn:'soundcloud:tracks:1',title:'Title',artist:'Artist',url:'https://soundcloud.com/a/b'};
const message=(id,content,user='1')=>({id,content,sender:{id:user,username:'viewer'}});
function setup(){const sent=[];const e=new Engine({sc:{find:async()=>track},kick:{say:async t=>sent.push(t)}});e.q.enabled=true;return {e,sent};}
test('chat request queues pending and acknowledges',async()=>{const {e,sent}=setup();await e.handle(message('a','!sr song'));assert.equal(e.q.items.length,1);assert.equal(e.q.items[0].status,'pending');assert(sent[0].includes('queued'));});
test('duplicate chat delivery does not enqueue twice',async()=>{const {e}=setup();await Promise.all([e.handle(message('a','!sr song')),e.handle(message('a','!sr song'))]);assert.equal(e.q.items.length,1);});
test('cooldown prevents chat floods',async()=>{const {e}=setup();await e.handle(message('a','!sr song'));await e.handle(message('b','!remove'));assert.equal(e.q.items.length,1);});
test('current is actual playback, not queue head',async()=>{const {e,sent}=setup();await e.handle(message('a','!sr song'));await e.handle(message('b','!current','2'));assert.equal(sent.at(-1),'No playback detected');});
test('playing announces metadata once per track',async()=>{const {e,sent}=setup();await e.playing(track.url);await e.playing(track.url);assert.equal(sent.length,1);assert(sent[0].includes('Title — Artist https://soundcloud.com/a/b'));});
test('accept does not falsely announce playback',async()=>{const {e,sent}=setup();const r=e.q.add(track,{id:'1',name:'viewer'});await e.action({action:'accept',id:r.id});assert.equal(sent.length,0);assert.equal(e.q.current,null);});
test('finish consumes accepted matching track',async()=>{const {e}=setup();const r=e.q.add(track,{id:'1',name:'viewer'});await e.action({action:'accept',id:r.id});await e.playing(track.url);await e.completed(track.url);assert.equal(e.q.items.length,0);assert.equal(e.q.current,null);});
test('unknown action is rejected',async()=>{await assert.rejects(setup().e.action({action:'send-arbitrary-chat'}));});
test('enable requires boolean',async()=>{await assert.rejects(setup().e.action({action:'enable',enabled:'yes'}));});
test('serial queue survives a rejected action',async()=>{const {e}=setup();await assert.rejects(e.action({action:'invalid'}));await e.action({action:'enable',enabled:false});assert.equal(e.q.enabled,false);});

test('disabled requests do not spend SoundCloud quota',async()=>{let calls=0;const e=new Engine({sc:{find:async()=>{calls++;return track;}},kick:{say:async()=>{}}});await e.handle(message('a','!sr song'));assert.equal(calls,0);});
test('rejected viewer requests receive an explanation',async()=>{const {e,sent}=setup();e.q.enabled=false;await e.handle(message('a','!sr song'));assert(sent[0].includes('disabled'));});
