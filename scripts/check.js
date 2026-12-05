// SPDX-License-Identifier: GPL-3.0-only
import {readdir,readFile,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(['node_modules','.data'].includes(e.name))continue;const p=`${dir}/${e.name}`;if(e.isDirectory())await walk(p);else if(p.endsWith('.js')){const r=spawnSync(process.execPath,['--check',p],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);}}}
await walk('.');
const m=JSON.parse(await readFile('extension/manifest.json','utf8'));assert.equal(m.manifest_version,3);
for(const p of [m.action.default_popup,m.background.service_worker,...Object.values(m.icons),...m.content_scripts.flatMap(x=>x.js)])await access('extension/'+p);
assert(!JSON.stringify(m).includes('<all_urls>'));assert(!m.externally_connectable);
console.log('All JavaScript parsed; manifest resource and permission checks passed.');
