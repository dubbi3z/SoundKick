// SPDX-License-Identifier: GPL-3.0-only
import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {Engine} from './engine.js';
import {SoundCloud,Kick} from './providers.js';
import {soundcloudURL} from './core.js';
const publicDir=new URL('../web/',import.meta.url);
export async function makeServer({port=4467,pairToken=randomBytes(32).toString('hex'),dataDir=new URL('../.data/',import.meta.url),offline=false}={}) {
  await mkdir(dataDir,{recursive:true,mode:0o700});
  const queueURL=new URL('queue.json',dataDir);
  let data;try{data=JSON.parse(await readFile(queueURL,'utf8'));}catch(e){if(e.code!=='ENOENT')throw Error('Queue file is corrupt; restore a backup before starting');}
  const engine=new Engine({data,save:async d=>{const tmp=new URL('queue.tmp',dataDir);await writeFile(tmp,JSON.stringify(d),{mode:0o600});await rename(tmp,queueURL);}});
  let worker=null,configured=false;
  const sameSecret=s=>{const a=Buffer.from(s||''),b=Buffer.from(pairToken);return a.length===b.length&&timingSafeEqual(a,b);};
  const stop=async()=>{if(worker){await worker.terminate();worker=null;}engine.diagnostics.reader='disconnected';};
  const startReader=async channel=>{
    await stop();if(offline)return;
    engine.diagnostics.reader='connecting';
    const w=worker=new Worker(new URL('./chat-worker.js',import.meta.url),{workerData:{channel}});
    w.on('message',m=>{if(worker!==w)return;
      if(m.type==='ready')engine.diagnostics.reader='connected';
      else if(m.type==='offline')engine.diagnostics.reader='disconnected';
      else if(m.type==='error'){engine.diagnostics.reader='error';engine.diagnostics.lastError='kick-js reader error; check channel/network, then reconnect';}
      else if(m.type==='chat')engine.handle(m.message).catch(()=>{engine.diagnostics.lastError='Chat processing failed';});
    });
    w.on('error',()=>{engine.diagnostics.reader='error';engine.diagnostics.lastError='kick-js unavailable or failed; install dependencies and reconnect';});
    w.on('exit',()=>{if(worker===w)engine.diagnostics.reader='disconnected';});
  };
  const staticFiles={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/relay':['relay.html','text/html'],'/relay.js':['relay.js','text/javascript'],'/LICENSE':['../LICENSE','text/plain']};
  const server=http.createServer(async(req,res)=>{
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    try {
      const address=server.address();const host=`localhost:${address.port}`,ipHost=`127.0.0.1:${address.port}`,origin=`http://${host}`;
      if(![host,ipHost].includes(req.headers.host))return send(403,{error:'Invalid Host'});
      res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
      const o=req.headers.origin;
      const extensionOrigin=/^chrome-extension:\/\/[a-p]{32}$/.test(o||'');
      if(o && o!==origin && o!==`http://${ipHost}` && !extensionOrigin)return send(403,{error:'Untrusted Origin'});
      if(o){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');}
      if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
      const path=new URL(req.url,origin).pathname;
      if(req.method==='GET' && staticFiles[path]) {
        const relay=path==='/relay';
        res.setHeader('Content-Security-Policy',relay?"default-src 'none'; script-src 'self' https://w.soundcloud.com; frame-src https://w.soundcloud.com; style-src 'self'; frame-ancestors 'self'":"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
        const [file,mime]=staticFiles[path];res.writeHead(200,{'Content-Type':mime});return res.end(await readFile(new URL(file,publicDir)));
      }
      if(!sameSecret((req.headers.authorization||'').replace(/^Bearer /,'')))return send(401,{error:'Pair SoundKick using the terminal pairing key'});
      if(req.method==='GET'&&path==='/api/state')return send(200,{...engine.q.view(),configured,diagnostics:engine.diagnostics});
      if(req.method!=='POST')return send(404,{error:'Not found'});
      if(!String(req.headers['content-type']).startsWith('application/json'))return send(415,{error:'JSON required'});
      let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>20000)return send(413,{error:'Body too large'});}
      let body;try{body=JSON.parse(text);}catch{return send(400,{error:'Invalid JSON'});}
      if(!body || typeof body!=='object' || Array.isArray(body))return send(400,{error:'JSON object required'});
      if(path==='/api/connect') {
        if(typeof body.soundcloudToken!=='string'||typeof body.kickToken!=='string'||!body.soundcloudToken.trim()||!body.kickToken.trim())throw Error('Both API access tokens are required');
        if(!/^[a-zA-Z0-9_-]{1,60}$/.test(body.channel)||!Number.isSafeInteger(body.broadcaster)||body.broadcaster<=0)throw Error('Invalid channel or broadcaster ID');
        const sc=new SoundCloud(body.soundcloudToken.trim()),kick=new Kick(body.kickToken.trim(),body.broadcaster);
        if(!offline){await kick.validate(body.channel);await sc.get('/tracks?q=music&access=playable&limit=1&linked_partitioning=true');}
        await engine.serial(async()=>{engine.sc=sc;engine.kick=kick;engine.q.enabled=false;configured=true;});
        await startReader(body.channel);return send(200,{ok:true,reader:engine.diagnostics.reader});
      }
      if(path==='/api/disconnect'){
        await stop();await engine.serial(async()=>{engine.q.enabled=false;engine.sc?.session.clear();engine.kick?.session.clear();engine.sc=null;engine.kick=null;configured=false;});return send(200,{ok:true});
      }
      if(path==='/api/revoke-soundcloud'){
        if(!engine.sc)throw Error('Not connected');await engine.sc.disconnect();engine.sc=null;engine.q.enabled=false;configured=false;return send(200,{ok:true});
      }
      if(!configured)return send(409,{error:'Connect both API tokens first'});
      if(path==='/api/action')return send(200,await engine.action(body));
      if(path==='/api/playing')return send(200,await engine.playing(soundcloudURL(body.url)));
      if(path==='/api/finished'){await engine.completed(soundcloudURL(body.url));return send(200,{ok:true});}
      return send(404,{error:'Not found'});
    } catch(e){send(400,{error:e.message?.startsWith('fetch')?'Provider network request failed':e.message||'Request failed'});}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,engine,pairToken,close:async()=>{await stop();await new Promise(r=>server.close(r));}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=await makeServer();
  console.log(`SoundKick local companion: http://localhost:4467\nPairing key (keep private): ${app.pairToken}\nProvider tokens are memory-only. Ctrl+C to stop.`);
  for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>app.close().then(()=>process.exit(0)));
}
