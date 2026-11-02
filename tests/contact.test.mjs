import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,advanceShift,advanceDay,summaryForAI,cleanDecision} from '../public/engine.js';
import {ensureBridge,hasContact,bridgeSummary,beginBridge,advanceBridge,dialogueSummary} from '../public/contact.js';
import {validateActions} from '../public/actions.js';
const decision=(actions=[],priority='builder',message='')=>({priority,build:'farm',stance:'isolation',reason:'Construir o no según nuestras prioridades.',actions,message});
test('la obra nunca aparece por el calendario ni por comentarios de la IA',()=>{
 const s=createWorld(12);for(let i=0;i<30;i++)advanceDay(s,{openai:decision([], 'farmer'),gemini:decision([], 'farmer')});
 assert.equal(s.bridge.status,'idle');
 assert.equal(hasContact(s),false);
 assert.equal(summaryForAI(s,'openai').other,null);
});
test('la orden de puente es una acción física válida y puede salir de cualquiera de las IA',()=>{
 assert.deepEqual(validateActions([{type:'bridge'}]),[{type:'bridge'}]);
 const s=createWorld(13);s.mode='manual';const [a,b]=s.civilizations;
 const wood=b.resources.wood,stone=b.resources.stone;
 advanceShift(s,{openai:decision([], 'farmer'),gemini:decision([{type:'bridge'}])},'manual');
 assert.equal(s.bridge.startedBy,'gemini');
 assert.ok(b.resources.wood>=0&&b.resources.stone>=0);
 assert.ok(s.events.some(e=>e.text.includes('8 madera y 3 piedra')));
 assert.equal(summaryForAI(s,'openai').other,null);
 assert.ok(s.bridge.progress>0&&s.bridge.progress<1);
});
test('el puente termina en dos turnos de seis horas con constructores asignados',()=>{
 const s=createWorld(14);s.mode='manual';
 advanceShift(s,{openai:decision([{type:'bridge'}]),gemini:decision([], 'farmer')},'manual');
 assert.equal(s.bridge.status,'building');
 advanceShift(s,{openai:decision(),gemini:decision([], 'farmer')},'manual');
 assert.equal(s.bridge.status,'complete');
 assert.equal(s.bridge.progress,1);
 assert.equal(s.day,0);assert.equal(s.hour,12);
 assert.equal(hasContact(s),true);
});
test('el primer mensaje se escribe después de construir, no lo inventa el motor',()=>{
 const s=createWorld(15);s.mode='manual';
 advanceShift(s,{openai:decision([{type:'bridge'}]),gemini:decision([], 'farmer')},'manual');
 advanceShift(s,{openai:decision(),gemini:decision([], 'farmer')},'manual');
 assert.equal(dialogueSummary(s).length,0);
 advanceShift(s,{openai:decision([], 'farmer','Hola, ¿podemos hablar?'),
 gemini:decision([], 'farmer','Tenemos curiosidad por conoceros.')},'manual');
 const messages=dialogueSummary(s);
 assert.equal(messages.length,2);
 assert.deepEqual(messages.map(x=>x.text),['Hola, ¿podemos hablar?','Tenemos curiosidad por conoceros.']);
 assert.ok(summaryForAI(s,'gemini').dialogue.some(x=>x.text==='Hola, ¿podemos hablar?'));
});
test('el silencio también es posible y la primera conversación no es un guion',()=>{
 const s=createWorld(16);s.mode='manual';
 for(let i=0;i<2;i++)advanceShift(s,{openai:decision(i===0?[{type:'bridge'}]:[]),gemini:decision([], 'farmer')},'manual');
 advanceShift(s,{openai:decision([], 'farmer'),gemini:decision([], 'farmer')},'manual');
 assert.deepEqual(dialogueSummary(s),[]);
});
test('sin materiales, se rechaza construir y no surge el contacto',()=>{
 const s=createWorld(17);s.mode='manual';
 const a=s.civilizations[0];a.resources.wood=0;a.resources.stone=0;
 advanceShift(s,{openai:decision([{type:'bridge'}]),gemini:decision([], 'farmer')},'manual');
 assert.equal(s.bridge.status,'idle');
 assert.equal(hasContact(s),false);
 assert.ok(s.events.some(e=>e.text.includes('materiales suficientes')));
});
test('un segundo gobierno puede contribuir sin pagar otra vez el costo de inicio',()=>{
 const s=createWorld(18),[a,b]=s.civilizations;
 assert.equal(beginBridge(s,a,()=>{}),true);
 const prior=b.resources.wood;
 assert.equal(beginBridge(s,b,()=>{}),true);
 assert.equal(b.resources.wood,prior-3);
 assert.deepEqual(s.bridge.contributors,['openai','gemini']);
});
test('sin constructores disponibles la obra no avanza sola',()=>{
 const s=createWorld(19),c=s.civilizations[0];
 beginBridge(s,c,()=>{});
 c.people.forEach(p=>{p.role='farmer';p.refusesWork=false;});
 advanceBridge(s,()=>{});
 assert.equal(s.bridge.progress,0);
});
test('una partida antigua que ya tuvo contacto no pierde el acceso al otro pueblo',()=>{
 const s=createWorld(20);s.day=27;s.contactDay=21;delete s.bridge;
 const b=ensureBridge(s);
 assert.equal(b.status,'complete');
 assert.equal(summaryForAI(s,'openai').contactEnabled,true);
});
test('una partida antigua anterior al día 21 no se comunica al llegar al día 21',()=>{
 const s=createWorld(21);s.day=19;s.contactDay=21;delete s.bridge;
 ensureBridge(s);
 s.day=22;
 assert.equal(hasContact(s),false);
 assert.equal(summaryForAI(s,'gemini').other,null);
});
test('antes del puente no se transmiten amenazas ni recursos privados del otro gobierno',()=>{
 const s=createWorld(22);
 const d=cleanDecision({priority:'builder',build:'house',stance:'raid',message:'Mensaje oculto',
 donateFood:20,actions:[{type:'bridge'}]},s.civilizations[0],s);
 assert.equal(d.message,'');assert.equal(d.stance,'isolation');assert.equal(d.donateFood,0);
 assert.deepEqual(d.actions,[{type:'bridge'}]);
 const info=summaryForAI(s,'gemini');
 assert.equal(info.other,null);assert.deepEqual(info.dialogue,[]);
});

test('se transmiten los 1200 caracteres completos tras el puente, sin recortes',()=>{
 const s=createWorld(138);s.mode='manual';
 const prefix='MENSAJE DIPLOMÁTICO: ';
 const msg=prefix+'x'.repeat(1200-prefix.length);
 assert.equal(msg.length,1200);
 for(let i=0;i<2;i++)advanceShift(s,{
  openai:decision(i===0?[{type:'bridge'}]:[]),
  gemini:decision([], 'farmer')
 },'manual');
 assert.equal(hasContact(s),true);
 advanceShift(s,{openai:decision([], 'farmer',msg),gemini:decision([], 'farmer')},'manual');
 const first=dialogueSummary(s).find(m=>m.from==='openai');
 assert.equal(first.text,msg);
 assert.equal(s.civilizations[0].lastDecision.message,msg);
 assert.equal(summaryForAI(s,'gemini').dialogue.find(m=>m.from==='openai').text,msg);
});
