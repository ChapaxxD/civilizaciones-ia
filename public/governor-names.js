/* Public-facing governor names are independent of stable save/API faction IDs. */
export const DEFAULT_GOVERNOR_NAMES={openai:'Civilización A',gemini:'Civilización B'};
export const GOVERNOR_IDS=['openai','gemini'];
export const MAX_GOVERNOR_NAME_LENGTH=40;

export function governorName(state,id){
 const name=state?.civilizations?.find(c=>c.id===id)?.name;
 return typeof name==='string'&&name.trim()?name:DEFAULT_GOVERNOR_NAMES[id]||String(id);
}

export function normalizeGovernorName(raw){
 if(typeof raw!=='string')throw Error('Escribí un nombre para cada civilización.');
 if(/[\u0000-\u001f\u007f<>]/.test(raw))throw Error('El nombre contiene caracteres no permitidos.');
 const name=raw.trim().replace(/\s+/g,' ');
 if(!name||name.length>MAX_GOVERNOR_NAME_LENGTH||/[\u0000-\u001f\u007f<>]/.test(name))
  throw Error('Cada nombre debe tener entre 1 y 40 caracteres, sin símbolos de control.');
 return name;
}

export function renameGovernors(state,names){
 if(!state||!Array.isArray(state.civilizations)||state.civilizations.length!==2||!names)
  throw Error('No se pudo configurar esta partida.');
 const a=normalizeGovernorName(names.openai),b=normalizeGovernorName(names.gemini);
 if(a.toLocaleLowerCase()===b.toLocaleLowerCase())throw Error('Usá nombres distintos para distinguir a los dos gobiernos.');
 const openai=state.civilizations.find(c=>c.id==='openai');
 const gemini=state.civilizations.find(c=>c.id==='gemini');
 if(!openai||!gemini)throw Error('La partida no contiene las dos civilizaciones esperadas.');
 openai.name=a;gemini.name=b;
 return state;
}

// These links are an optional convenience, NEVER inferred from an arbitrary user URL.
// A custom model can be used manually even when there is no known shortcut.
export function modelChatUrl(name){
 const clean=String(name||'').trim().toLocaleLowerCase();
 if(/^claude(?:\b|[-\s])/u.test(clean))return 'https://claude.ai/';
 if(/^(?:chatgpt|gpt(?:\b|[-\s])|openai\b)/u.test(clean))return 'https://chatgpt.com/';
 if(/^gemini(?:\b|[-\s])/u.test(clean))return 'https://gemini.google.com/';
 if(/^grok(?:\b|[-\s])/u.test(clean))return 'https://grok.com/';
 if(/^deepseek(?:\b|[-\s])/u.test(clean))return 'https://chat.deepseek.com/';
 if(/^qwen(?:\b|[-\s])/u.test(clean))return 'https://chat.qwen.ai/';
 if(/^copilot(?:\b|[-\s])/u.test(clean))return 'https://copilot.microsoft.com/';
 return null;
}
