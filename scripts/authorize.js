// SPDX-License-Identifier: GPL-3.0-only
// Local interactive PKCE helper. Tokens are intentionally shown only in this terminal.
import http from 'node:http';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
const provider=process.argv[2];if(!['kick','soundcloud'].includes(provider))throw Error('Usage: node scripts/authorize.js kick|soundcloud');
const prefix=provider==='kick'?'KICK':'SOUNDCLOUD';const clientId=process.env[`${prefix}_CLIENT_ID`],secret=process.env[`${prefix}_CLIENT_SECRET`];
if(!clientId||!secret)throw Error(`Set ${prefix}_CLIENT_ID and ${prefix}_CLIENT_SECRET in your environment`);
const redirect='http://localhost:4468/callback';
const state=randomBytes(32).toString('hex'),verifier=randomBytes(48).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
const host=provider==='kick'?'https://id.kick.com':'https://secure.soundcloud.com';
const authorize=new URL(provider==='kick'?'/oauth/authorize':'/authorize',host);
for(const [k,v]of Object.entries({client_id:clientId,redirect_uri:redirect,response_type:'code',state,code_challenge:challenge,code_challenge_method:'S256',...(provider==='kick'?{scope:'chat:write channel:read'}:{})}))authorize.searchParams.set(k,v);
let used=false;
const server=http.createServer(async(req,res)=>{
 res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
 const u=new URL(req.url,redirect),s=Buffer.from(u.searchParams.get('state')||''),expected=Buffer.from(state);
 if(req.method!=='GET'||req.headers.host!=='localhost:4468'||u.pathname!=='/callback'||s.length!==expected.length||!timingSafeEqual(s,expected)||used){res.writeHead(400);return res.end('Invalid OAuth callback');}
 used=true;
 try {
  const code=u.searchParams.get('code');if(!code)throw Error('Authorization denied');
  const r=await fetch(new URL('/oauth/token',host),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,client_secret:secret,redirect_uri:redirect,code_verifier:verifier,code}),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!r.ok)throw Error(`Token exchange returned HTTP ${r.status}`);
  const data=await r.json();if(!data.access_token)throw Error('Token response is missing access_token');
  console.log('Private token response — do not paste into chats, logs, or source control:\n'+JSON.stringify(data,null,2));
  res.end('Authorized. Return to your local terminal and paste the access token into SoundKick. Close this tab.');
 }catch(e){res.writeHead(400);res.end('Authorization failed. See local terminal.');console.error(e.message);}finally{server.close();}
});
server.listen(4468,'127.0.0.1',()=>console.log(`Register this exact redirect URI first: ${redirect}\nOpen this URL in your browser:\n${authorize.href}`));
setTimeout(()=>{server.close();},5*60*1000).unref();
