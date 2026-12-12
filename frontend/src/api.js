export async function post(path,data){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!r.ok){
  const text=await r.text();
  let message=text;
  try{message=JSON.parse(text).message||text;}catch{}
  throw Error(message||'Error '+r.status);
 }
 return r.json();
}

// Acepta JSON directo o un único bloque ```json que envuelva toda la respuesta; cualquier otro texto es un error.
export function parseAgentJson(raw){
 let text=(raw||'').trim();
 if(!text.startsWith('{')){
  const m=text.match(/^```json[ \t]*\r?\n([\s\S]*)\r?\n```$/);
  if(!m||m[1].includes('```'))throw Error('Pega solo el JSON o un único bloque ```json, sin texto adicional');
  text=m[1].trim();
 }
 try{return JSON.parse(text);}catch{throw Error('El JSON no es válido o tiene texto adicional');}
}
