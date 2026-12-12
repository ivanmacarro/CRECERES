import React,{useState} from 'react';
import {post} from './api.js';
export default function App(){
 const [brief,setBrief]=useState({company:'',sector:'',website:'',context:''});
 const [research,setResearch]=useState(null),[answers,setAnswers]=useState({}),[plan,setPlan]=useState(null);
 const [prompt1,setPrompt1]=useState(''),[prompt2,setPrompt2]=useState(''),[raw1,setRaw1]=useState(''),[raw2,setRaw2]=useState('');
 const [overlaps,setOverlaps]=useState([]),[speaker,setSpeaker]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
 const [lockedBrief,setLockedBrief]=useState(null);
 async function run(fn){setBusy(true);setMessage('');try{await fn()}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 function acceptResearch(r){if(!r||!Array.isArray(r.questions)||!r.questions.length||!Array.isArray(r.facts)||!Array.isArray(r.hypotheses)||!['external','demo'].includes(r.mode)||r.questions.some(q=>!q?.id||!q?.text)||new Set(r.questions.map(q=>q.id)).size!==r.questions.length)throw Error('JSON de investigación no válido');setResearch(r);setAnswers({});setPlan(null);setSaved(false);setPrompt2('');setRaw2('');setLockedBrief({...brief});}
 const input=()=>{if(!lockedBrief||!research||research.questions.some(q=>!answers[q.id]?.trim()))throw Error('Completa todas las respuestas (o indica No sabemos)');return {brief:lockedBrief,research,answers};};
 async function acceptPlan(p){if(!p||p.company!==lockedBrief.company)throw Error('La empresa no coincide');const r=await post('plan/review',p);setPlan(p);setOverlaps(r.overlaps);setSaved(false);}
 function reset(){setResearch(null);setPlan(null);setLockedBrief(null);setPrompt1('');setRaw1('');setPrompt2('');setRaw2('');setSaved(false);}
 const button=(label,fn)=> <button type="button" className="btn btn-outline-primary me-2 mb-2" disabled={busy} onClick={()=>run(fn)}>{label}</button>;
 return <main className="container py-4"><h1>CRECERES</h1><p>Base funcional · diseño pendiente de Figma · agentes externos mediante copia de JSON.</p>
 {message&&<div role="status" className="alert alert-info">{message}</div>}
 <section className="border rounded p-3 mb-3"><h2>1. Empresa</h2>{Object.keys(brief).map(k=><label key={k} className="d-block mb-2">{({company:'Empresa',sector:'Sector',website:'Web oficial',context:'Contexto manual'})[k]}<input className="form-control" value={brief[k]} onChange={e=>{setBrief({...brief,[k]:e.target.value});reset()}}/></label>)}
 {button('Preparar prompt consultor',async()=>setPrompt1((await post('research/prompt',brief)).prompt))}
 {button('Usar ejemplo simulado',async()=>acceptResearch(await post('research/demo',brief)))}
 {prompt1&&<><textarea className="form-control mb-2" rows="7" readOnly value={prompt1}/>{button('Copiar prompt',()=>navigator.clipboard.writeText(prompt1))}</>}
 <label className="d-block">Pegar JSON del consultor<textarea className="form-control mb-2" rows="4" value={raw1} onChange={e=>setRaw1(e.target.value)}/></label>
 {button('Importar investigación',async()=>{if(!brief.company.trim()||!brief.sector.trim())throw Error('Introduce empresa y sector');acceptResearch(JSON.parse(raw1));})}</section>
 {research&&<section className="border rounded p-3 mb-3"><h2>2. Entrevista con Nexo</h2><p>Modo: {research.mode==='demo'?'simulación':'agente externo; revisar fuentes'}</p>
 <details><summary>Hechos e hipótesis</summary><ul>{research.facts.map((f,i)=><li key={i}>{f.text} — {f.source}</li>)}{research.hypotheses.map((h,i)=><li key={'h'+i}>Hipótesis: {h}</li>)}</ul></details>
 {research.questions.map(q=><label key={q.id} className="d-block mb-2">{q.text}<textarea className="form-control" value={answers[q.id]||''} onChange={e=>{setAnswers({...answers,[q.id]:e.target.value});setPlan(null);setPrompt2('');setRaw2('');setSaved(false)}}/></label>)}
 {button('Preparar prompt planificador',async()=>setPrompt2((await post('plan/prompt',input())).prompt))}
 {button('Generar esquema simulado',async()=>acceptPlan(await post('plan/demo',input())))}
 {prompt2&&<><textarea className="form-control mb-2" rows="7" readOnly value={prompt2}/>{button('Copiar prompt',()=>navigator.clipboard.writeText(prompt2))}</>}
 <label className="d-block">Pegar JSON del planificador<textarea className="form-control mb-2" rows="4" value={raw2} onChange={e=>setRaw2(e.target.value)}/></label>{button('Importar esquema',async()=>{input();await acceptPlan(JSON.parse(raw2))})}</section>}
 {plan&&<section className="border rounded p-3"><div id="printable"><h2>3. Esquema · {plan.company}</h2><p>Modo {plan.mode} · {speaker||'Ponente pendiente'} · borrador de formación</p>{plan.topics.map(t=><article key={t.key} className="mb-3"><h3 className="h5">{t.title}</h3><p>{t.reason}</p><p>Ejemplo: {t.example}</p></article>)}<h3 className="h5">Próximos pasos</h3><ul>{plan.nextSteps.map((s,i)=><li key={i}>{s}</li>)}</ul>{overlaps.length>0&&<div><h3 className="h5">Temas repetidos: revisar</h3>{overlaps.map((o,i)=><p key={i}>{o.title} — ya registrado por {o.previousSpeaker}: {o.previousTitle}</p>)}</div>}</div>
 <label className="d-block">Ponente<input className="form-control mb-2" value={speaker} onChange={e=>setSpeaker(e.target.value)}/></label>
 <button className="btn btn-primary me-2" disabled={busy||saved} onClick={()=>run(async()=>{if(!speaker.trim())throw Error('Introduce ponente');await post('history',{plan,speaker});setSaved(true);setMessage('Esquema guardado en historial')})}>{saved?'Guardado':'Guardar tras revisar'}</button>
 <button className="btn btn-outline-primary" onClick={()=>window.print()}>Guardar PDF / imprimir</button></section>}
 </main>;
}