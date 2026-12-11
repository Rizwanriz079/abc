'use client';
import React,{useState} from 'react';
export default function Assistant({data,path,form}:any){
 const [prompt,setPrompt]=useState(''),[result,setResult]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function ask(fields:any){
  setBusy(true);setError('');setResult(null);
  try{const res=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'assistant',fields})});const body=await res.json();if(!res.ok||!body.assistantResult)throw Error(body.error||'Please reopen the workspace.');setResult(body.assistantResult)}
  catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 return <><section className="panel"><div className="panel-head"><h2>Run a workflow</h2><small>{data.region} · {data.person.jobTitle}</small></div><div className="assistant-grid">{data.workflows.map((w:any)=><button key={w.id} disabled={busy} onClick={()=>ask({workflow:w.id})}><b>{w.label}</b><small>{w.description}</small></button>)}</div></section>
 <section className="panel"><div className="panel-head"><h2>Ask in your own words</h2><span className="pill">{data.aiConfigured?'API key configured':'API key required'}</span></div>
 {data.aiConfigured?<form onSubmit={e=>{e.preventDefault();ask({prompt})}}><label className="field">Your request<input value={prompt} maxLength={800} placeholder="Which jobs are waiting for me?" onChange={e=>setPrompt(e.target.value)} required/></label><small>Your request is sent to OpenAI to select a workflow. Formworks retrieves the matching records.</small><p><button className="btn" disabled={busy||!prompt.trim()}>Find workflow</button></p></form>:<p className="muted">{data.person.role==='Super Admin'?'Connect a server-side OpenAI API key to interpret custom requests.':'Your administrator can connect OpenAI for custom requests.'} You can use the workflows above now.</p>}</section>
 <div aria-live="polite">{busy&&<p>Checking your workspace…</p>}{error&&<p role="alert">{error}</p>}{result&&<section className="panel"><div className="panel-head"><h2>{result.label}</h2><small>{result.items.length} records</small></div>{!result.items.length&&<p>No matching records in this workspace.</p>}{result.items.map((r:any,i:number)=><div className="task" key={i}><span><b>{r.label}</b><small>{r.detail}</small></span>{r.action&&<button className="btn secondary" onClick={()=>{setResult(null);form(r.action==='activate'?'Activate '+r.label:r.button+' · '+r.label,r.action,[],r.fields,r.action==='activate'?'Activate & assign tasks':r.button)}}>{r.button}</button>}</div>)}</section>}</div></>
}
