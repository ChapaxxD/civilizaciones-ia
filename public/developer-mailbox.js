/* Suggestions from LLM governments to the human developer.
   This mailbox is NOT diplomacy, a simulation action or an instruction channel.
   Nothing in it can alter physics, costs, citizen decisions or model prompts
   other than the originating government's own review receipt. */
export const NOTE_TYPES=['limitation','bug','improvement','question'];
export const NOTE_STATUS=['pending','reviewing','considering','implemented','declined'];
export const NOTE_LIMITS={title:100,detail:850,proposal:650,reply:650};
const validText=(value,key,required)=>{
 if(value===undefined||value===null||value===''){
  if(required)throw Error('La nota al desarrollador necesita '+key+'.');
  return '';
 }
 if(typeof value!=='string')throw Error('El campo '+key+' debe ser texto.');
 const clean=value.trim();
 if(required&&!clean)throw Error('La nota al desarrollador necesita '+key+'.');
 if(clean.length>NOTE_LIMITS[key])throw Error('El campo '+key+' supera el máximo de '+NOTE_LIMITS[key]+' caracteres.');
 return clean;
};
export function validateDeveloperNote(value){
 if(value===null||value===undefined||value==='')return null;
 if(typeof value!=='object'||Array.isArray(value))throw Error('developerNote debe ser un objeto o null.');
 if(!NOTE_TYPES.includes(value.type))throw Error('developerNote.type debe ser limitation, bug, improvement o question.');
 return {type:value.type,title:validText(value.title,'title',true),
  detail:validText(value.detail,'detail',true),proposal:validText(value.proposal,'proposal',false)};
}
export function ensureMailbox(state){
 if(!Array.isArray(state.developerInbox))state.developerInbox=[];
 if(!Number.isSafeInteger(state.developerNoteId)||state.developerNoteId<1){
  state.developerNoteId=state.developerInbox.reduce((n,item)=>Math.max(n,Number(item?.serial)||0),0)+1;
 }
 return state.developerInbox;
}
export function submitDeveloperNote(state,c,raw){
 const note=validateDeveloperNote(raw);
 if(!note||!c?.id||!state.civilizations?.some(v=>v.id===c.id))return null;
 const box=ensureMailbox(state),serial=state.developerNoteId++;
 const entry={id:'dev-'+serial,serial,from:c.id,fromName:c.name,day:state.day,
  hour:state.hour??0,status:'pending',reply:'',...note};
 box.push(entry);
 // Keep reports bounded, without deleting records from the exported save.
 // Mailbox is capped at 1000; at the limit refuse new submissions explicitly.
 if(box.length>1000){box.pop();state.developerNoteId--;return null;}
 return entry;
}
export function developerReceipts(state,who){
 return (state.developerInbox||[]).filter(note=>note.from===who)
  .slice(-8).map(note=>({id:note.id,day:note.day,title:note.title,
   status:NOTE_STATUS.includes(note.status)?note.status:'pending',reply:note.reply||''}));
}
export function reviewDeveloperNote(state,id,status,reply=''){
 const box=ensureMailbox(state),entry=box.find(note=>note.id===id);
 if(!entry)throw Error('No se encontró esta propuesta.');
 if(!NOTE_STATUS.includes(status))throw Error('Estado de revisión desconocido.');
 const checked=validText(reply,'reply',false);
 entry.status=status;entry.reply=checked;
 return entry;
}
export function mailboxSummary(state){
 const box=state.developerInbox||[];
 return {total:box.length,pending:box.filter(n=>n.status==='pending').length,
  fromOpenAI:box.filter(n=>n.from==='openai').length,
  fromGemini:box.filter(n=>n.from==='gemini').length};
}
