// SPDX-License-Identifier: GPL-3.0-only
export class ApiError extends Error {constructor(provider,status){super(`${provider} returned HTTP ${status}`);this.status=status;}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function request(url,{provider='API',fetcher=fetch,sleeper=sleep,read=true,...options}={}) {
  for(let n=0;;n++) {
    const r=await fetcher(url,{...options,signal:options.signal||AbortSignal.timeout(15000),redirect:'error'});
    if(r.status===429 && read && n<2) {
      const retry=Number(r.headers.get('retry-after'));
      if(Number.isFinite(retry)&&retry>30)throw new ApiError(provider,429);
      await sleeper(Math.min(30000,Math.max(1000*2**n,(retry||0)*1000)));continue;
    }
    if(!r.ok)throw new ApiError(provider,r.status);
    if(r.status===204)return null;
    return r.json();
  }
}
