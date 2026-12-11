import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,advanceShift} from '../public/engine.js';
import {validateManualDecision} from '../public/manual.js';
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
const manualFlow=process.env.CIVITAS_SCENARIO==='manual-flow';
const imported=process.env.CIVITAS_SCENARIO==='imported'||manualFlow;
const chrome=spawn(process.env.CHROME||'google-chrome',[
 '--headless=new','--no-sandbox','--disable-dev-shm-usage',
 '--enable-unsafe-swiftshader','--use-angle=swiftshader',
 '--remote-allow-origins=*','--remote-debugging-port=0',
 '--user-data-dir='+tmp,'--no-first-run','--no-default-browser-check',imported?'about:blank':base
],{stdio:['ignore','ignore','pipe']});
let stderr='';chrome.stderr.on('data',buf=>{stderr+=buf.toString().slice(0,4000);});
let ws=null,exceptions=[],messages=[],chromeStopped=false;
chrome.once('exit',()=>{chromeStopped=true;});
try{
 let debuggerPort;
 for(let i=0;i<160;i++){
  try{debuggerPort=Number((await readFile(join(tmp,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(debuggerPort)break;}catch{}
  if(chromeStopped)throw Error('Chrome exited: '+stderr.slice(-3500));
  await delay(150);
 }
 if(!debuggerPort)throw Error('Chrome debugger did not start within 24s. Chrome exit='+chromeStopped+' stderr='+stderr.slice(-3500));
 let target;
 for(let i=0;i<40;i++){
  const tabs=await (await fetch('http://127.0.0.1:'+debuggerPort+'/json')).json();
  target=tabs.find(t=>t.type==='page'&&(imported?t.url==='about:blank':t.url.startsWith(base)));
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
 await send('Runtime.enable');await send('Page.enable');
 if(imported){
  const saved=createWorld(798);saved.mode='manual';saved.day=12;saved.hour=6;
  saved.bridge.status='complete';saved.bridge.progress=1;
  for(const c of saved.civilizations){
   for(let i=0;i<3;i++)c.buildings.push({kind:'farm',progress:.15+i*.23,x:c.side*(28+i*4.3),z:9});
   c.lastDecision={priority:'builder',build:'farm',stance:'cooperate',reason:'Priorizar obras pendientes',actions:[{type:'work_on',buildingId:4}],message:'Nos gustaría conversar'};
  }
  const workingPlan={farmer:2,water:2,wood:1,stone:1,builder:3,explorer:1};
  advanceShift(saved,{
   openai:{priority:'builder',build:'farm',stance:'cooperate',reason:'Medir productividad',laborPlan:workingPlan,actions:[{type:'work_on',buildingId:4}]},
   gemini:{priority:'farmer',build:'farm',stance:'cooperate',reason:'Comparar productividad',laborPlan:{farmer:4,water:2,wood:1,stone:1,builder:1,explorer:1}}
  },'manual');
  const initial=manualFlow?createWorld(34791):saved;
  if(manualFlow){
   initial.mode='manual';
   initial.manual={day:1,hour:0,decisions:{openai:validateManualDecision({priority:'water',build:'well',stance:'isolation',reason:'Preservar agua.'})}};
  }
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem("civitas-save-v2",'+JSON.stringify(JSON.stringify(initial))+')'});
  await send('Page.navigate',{url:base});
 }else await send('Page.reload',{ignoreCache:true});
 await delay(8000);
 const expression='JSON.stringify({canvas:!!document.querySelector("#scene canvas"),loader:!!document.querySelector(".scene-loading"),headline:document.querySelector(".scene-loading")?.textContent,body:document.body?.innerText?.slice(0,180),labor:document.querySelector("#openai-labor-productivity")?.textContent?.slice(0,300),labor2:document.querySelector("#gemini-labor-productivity")?.textContent?.slice(0,300)})';
 const result=await send('Runtime.evaluate',{expression,returnByValue:true});
 const output=result.result?.result?.value||'null';
 console.log(imported?'BROWSER_IMPORTED_SAVE:':'BROWSER_SMOKE:',output);
 if(messages.length)console.log('BROWSER_CONSOLE:',messages.slice(-12));
 if(exceptions.length)console.log('BROWSER_EXCEPTIONS:',exceptions.slice(-8));
 const info=JSON.parse(output);
 if(!info.canvas||info.loader||exceptions.length)throw Error((imported?'Imported':'New')+' 3D world failed to initialize. '+JSON.stringify({info,exceptions,messages}));
 if(imported&&!manualFlow&&(!info.labor?.includes('Producción')||!info.labor2?.includes('Experiencia ganada')))
  throw Error('Imported world did not render measured productivity: '+JSON.stringify(info));

 if(!imported){
  const scenario=String.raw`(async()=>{
    const get=id=>document.getElementById(id);
    if(!get('governor-dialog')?.open)throw Error('First visit did not offer governor setup');
    if(get('card-openai').querySelector('h2').textContent!=='Civilización A')throw Error('Hardcoded model in default card');
    get('governor-name-openai').value='Claude Sonnet';
    get('governor-name-gemini').value='DeepSeek R1';
    get('governor-save').click();
    if(get('governor-dialog').open)throw Error('Setup did not close');
    const state=JSON.parse(localStorage.getItem('civitas-save-v2'));
    if(state.civilizations[0].id!=='openai'||state.civilizations[0].name!=='Claude Sonnet'||state.civilizations[1].name!=='DeepSeek R1')throw Error('Names not saved with stable IDs');
    if(get('card-openai').querySelector('h2').textContent!=='Claude Sonnet'||get('card-gemini').querySelector('h2').textContent!=='DeepSeek R1')throw Error('Card names not updated');
    if(get('camera-west').textContent!=='Claude Sonnet'||!get('contact-dialogue-title').textContent.includes('DeepSeek R1'))throw Error('Secondary UI did not update');
    if(get('manual-link-openai').hidden||!get('manual-link-openai').href.startsWith('https://claude.ai/'))throw Error('Claude shortcut missing');
    get('configure-governors').click();
    get('governor-name-openai').value='Ollama local';
    get('governor-save').click();
    if(!get('manual-link-openai').hidden)throw Error('Unknown model must not get fabricated shortcut');
    const saved=JSON.parse(localStorage.getItem('civitas-save-v2'));
    if(saved.civilizations[0].name!=='Ollama local')throw Error('Renamed model not persisted');
    get('manual-mode-btn').click();
    if(!get('manual-card-openai').querySelector('strong[data-governor]').textContent.includes('Ollama local'))throw Error('Manual panel not updated');
    return {ok:true,nameA:saved.civilizations[0].name,nameB:saved.civilizations[1].name,mode:saved.mode};
  })()`;
  const ui=await send('Runtime.evaluate',{expression:scenario,awaitPromise:true,returnByValue:true});
  if(ui.result?.exceptionDetails||!ui.result?.result?.value?.ok)throw Error('Browser governor setup failed: '+JSON.stringify(ui.result));
  console.log('BROWSER_GOVERNOR_SETUP:',JSON.stringify(ui.result.result.value));
 }

 if(manualFlow){
  const scenario=String.raw`(async()=>{
    const get=id=>document.getElementById(id);
    const key='civitas-save-v2';
    const first=JSON.parse(localStorage.getItem(key));
    if(first.mode!=='manual'||!first.manual?.decisions?.openai)throw Error('Initial pending decision not loaded');
    if(get('manual-status-openai').textContent!=='Lista ✓')throw Error('First government not marked ready');
    if(get('manual-execute').disabled!==true)throw Error('Execution enabled prematurely');
    const backup=localStorage.getItem(key);
    get('manual-clear-openai').click();
    if(JSON.parse(localStorage.getItem(key)).manual.decisions.openai)throw Error('Clear did not remove pending decision');
    const file=new File([backup],'manual-pending.json',{type:'application/json'});
    const transfer=new DataTransfer();transfer.items.add(file);
    const input=get('import-input');input.files=transfer.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(ok=>setTimeout(ok,450));
    const restored=JSON.parse(localStorage.getItem(key));
    if(!restored.manual?.decisions?.openai)throw Error('Imported pending decision not restored');
    if(restored.manual.decisions.gemini)throw Error('Other government must still be pending');
    get('manual-raw-gemini').value=JSON.stringify({priority:'farmer',build:'farm',stance:'isolation',reason:'Conservar alimentos.'});
    get('manual-import-gemini').click();
    get('manual-save-gemini').click();
    if(get('manual-execute').disabled)throw Error('Both decisions not ready');
    get('manual-execute').click();
    const result=JSON.parse(localStorage.getItem(key));
    if(result.mode!=='manual'||result.hour!==6||result.day!==0)throw Error('Invalid final clock '+result.day+'/'+result.hour);
    if(result.civilizations.some(c=>c.lastDecision?.source!=='manual'))throw Error('Manual source was not recorded');
    if(Object.keys(result.manual?.decisions||{}).length)throw Error('Pending decisions not cleared');
    return {ok:true,day:result.day,hour:result.hour,firstRestored:true,manualSources:result.civilizations.map(c=>c.lastDecision.source)};
  })()`;
  const ui=await send('Runtime.evaluate',{expression:scenario,awaitPromise:true,returnByValue:true});
  if(ui.result?.exceptionDetails||!ui.result?.result?.value?.ok)throw Error('Browser manual flow failed: '+JSON.stringify(ui.result));
  console.log('BROWSER_MANUAL_FLOW:',JSON.stringify(ui.result.result.value));
 }

}finally{
 ws?.close();chrome.kill('SIGTERM');server.close();
 await Promise.race([new Promise(ok=>chrome.once('exit',ok)),delay(1500)]);
 await rm(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:250});
}
