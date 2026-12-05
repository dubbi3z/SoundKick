// SPDX-License-Identifier: GPL-3.0-only
import {parentPort,workerData} from 'node:worker_threads';
import {createClient} from '@retconned/kick-js';
const client=createClient(workerData.channel,{readOnly:true,logger:false});
client.on('ready',()=>parentPort.postMessage({type:'ready'}));
client.on('disconnect',()=>parentPort.postMessage({type:'offline'}));
client.on('error',()=>parentPort.postMessage({type:'error'}));
client.on('ChatMessage',m=>parentPort.postMessage({type:'chat',message:{id:m.id,content:m.content,sender:{id:m.sender?.id,username:m.sender?.username}}}));
