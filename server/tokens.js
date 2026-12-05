// SPDX-License-Identifier: GPL-3.0-only
import {request} from './http-client.js';
export class TokenSession {
  constructor(provider,access,{clientId,clientSecret,refreshToken,transport=request}={}){
    this.provider=provider;this.access=access;this.clientId=clientId;this.secret=clientSecret;this.refreshToken=refreshToken;this.transport=transport;this.flight=null;this.expiresAt=Infinity;
  }
  refresh(){
    if(this.flight)return this.flight;
    if(!this.clientId||!this.secret||!this.refreshToken)return Promise.reject(Error(`${this.provider} access token expired; reconnect with a fresh token`));
    const refresh=this.refreshToken;this.refreshToken='';
    this.flight=(async()=>{
      const endpoint=this.provider==='SoundCloud'?'https://secure.soundcloud.com/oauth/token':'https://id.kick.com/oauth/token';
      const r=await this.transport(endpoint,{provider:this.provider,read:false,method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({grant_type:'refresh_token',client_id:this.clientId,client_secret:this.secret,refresh_token:refresh})});
      if(!r.access_token)throw Error('Refresh response missing access token');
      this.access=r.access_token;this.refreshToken=r.refresh_token||'';this.expiresAt=Date.now()+Number(r.expires_in||3600)*1000;
    })().finally(()=>{this.flight=null;});
    return this.flight;
  }
  async send(url,options={},transport=request){
    if(this.expiresAt-Date.now()<60000)await this.refresh();
    const call=()=>transport(url,{...options,headers:{...options.headers,Authorization:`${this.provider==='SoundCloud'?'OAuth':'Bearer'} ${this.access}`}});
    try{return await call();}catch(e){if(e.status!==401)throw e;await this.refresh();return call();}
  }
  clear(){this.access='';this.refreshToken='';this.secret='';}
}
export function environmentCredentials(provider){
 const p=provider==='SoundCloud'?'SOUNDCLOUD':'KICK';
 return {clientId:process.env[p+'_CLIENT_ID'],clientSecret:process.env[p+'_CLIENT_SECRET'],refreshToken:process.env[p+'_REFRESH_TOKEN']};
}
