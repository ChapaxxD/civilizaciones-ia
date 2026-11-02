import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld} from '../public/engine.js';
const publicDir=resolve('public'),tmp=await mkdtemp(join(tmpdir(),'civitas-chrome-'));
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/')pathname='/index.html';
  const dest=resolve(publicDir,'.'+pathname);
  if(!dest.startsWith(publicDir+'/'))throw Error('Bad path');
  const data=await readFile(dest);
  res.writeHead(200,{'Content-Type':mime[extname(dest)]||'application/octet-stream'}).end(data);
 }catch(err){res.writeHead(404).end('Not found');}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port;
const chrome=spawn(process.env.CHROME||'google-chrome',[
 '--headless=new','--no-sandbox','--disable-dev-shm-usage',
 '--enable-unsafe-swiftshader','--use-angle=swiftshader',
 '--remote-allow-origins=*','--remote-debugging-port=0',
 '--user-data-dir='+tmp,'--no-first-run','--no-default-browser-check',base
],{stdio:['ignore','ignore','pipe']});
let stderr='';chrome.stderr.on('data',buf=>{stderr+=buf.toString().slice(0,4000);});
let ws=null,exceptions=[],messages=[],chromeStopped=false;
chrome.once('exit',()=>{chromeStopped=true;});
try{
 let debuggerPort;
 for(let i=0;i<65;i++){
  try{debuggerPort=Number((await readFile(join(tmp,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(debuggerPort)break;}catch{}
  if(chromeStopped)throw Error('Chrome exited: '+stderr.slice(-3500));
  await delay(150);
 }
 if(!debuggerPort)throw Error('Chrome debugger did not start: '+stderr.slice(-3500));
 let target;
 for(let i=0;i<40;i++){
  const tabs=await (await fetch('http://127.0.0.1:'+debuggerPort+'/json')).json();
  target=tabs.find(t=>t.type==='page'&&t.url.startsWith(base));
  if(target)break;
  await delay(150);
 }
 if(!target)throw Error('No target tab.');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',fail,{once:true});});
 let seq=0;const pending=new Map();
 ws.addEventListener('message',ev=>{
  const p=JSON.parse(ev.data);
  if(p.id){const r=pending.get(p.id);if(r){pending.delete(p.id);r(p);}return;}
  if(p.method==='Runtime.exceptionThrown')exceptions.push(p.params.exceptionDetails?.exception?.description||p.params.exceptionDetails?.text);
  if(p.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(p.params.type))messages.push(p.params.args.map(a=>a.value||a.description).join(' '));
 });
 const send=(method,params={})=>new Promise(ok=>{const id=++seq;pending.set(id,ok);ws.send(JSON.stringify({id,method,params}));});
 await send('Runtime.enable');await send('Page.enable');await send('Page.reload',{ignoreCache:true});
 await delay(8000);
 const expression='JSON.stringify({canvas:!!document.querySelector("#scene canvas"),loader:!!document.querySelector(".scene-loading"),headline:document.querySelector(".scene-loading")?.textContent,body:document.body?.innerText?.slice(0,180)})';
 const result=await send('Runtime.evaluate',{expression,returnByValue:true});
 const output=result.result?.result?.value||'null';
 console.log('BROWSER_SMOKE:',output);
 if(messages.length)console.log('BROWSER_CONSOLE:',messages.slice(-12));
 if(exceptions.length)console.log('BROWSER_EXCEPTIONS:',exceptions.slice(-8));
 const info=JSON.parse(output);
 if(!info.canvas||info.loader||exceptions.length)throw Error('3D world failed to initialize. '+JSON.stringify({info,exceptions,messages}));
 const saved=createWorld(798);saved.mode='manual';saved.day=12;saved.hour=6;
 saved.bridge.status='complete';saved.bridge.progress=1;
 for(const c of saved.civilizations){
  for(let i=0;i<3;i++)c.buildings.push({kind:'farm',progress:.15+i*.23,x:c.side*(28+i*4.3),z:9});
  c.lastDecision={priority:'builder',build:'farm',stance:'cooperate',reason:'Priorizar obras pendientes',actions:[{type:'work_on',buildingId:4}],message:'Nos gustaría conversar'};
 }
 await send('Runtime.evaluate',{expression:'localStorage.setItem("civitas-save-v2",'+JSON.stringify(JSON.stringify(saved))+')'});
 exceptions=[];messages=[];
 await send('Page.reload',{ignoreCache:true});await delay(6500);
 const savedResult=await send('Runtime.evaluate',{expression,returnByValue:true});
 const savedInfo=JSON.parse(savedResult.result?.result?.value||'null');
 console.log('BROWSER_IMPORTED_SAVE:',JSON.stringify(savedInfo));
 if(exceptions.length)console.log('BROWSER_IMPORTED_EXCEPTIONS:',exceptions);
 if(!savedInfo.canvas||savedInfo.loader||exceptions.length)throw Error('Imported 3D save failed. '+JSON.stringify({savedInfo,exceptions,messages}));

}finally{
 ws?.close();chrome.kill('SIGTERM');server.close();
 await Promise.race([new Promise(ok=>chrome.once('exit',ok)),delay(1500)]);
 await rm(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:250});
}
