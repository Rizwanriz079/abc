'use client';
import React,{useEffect,useState} from 'react';
export default function ResetWorkspace(){
 const [data,D]=useState<any>({state:'loading'}),[error,E]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{fetch('/api/reset-workspace',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Unable to check the workspace.');D(await r.json())}).catch(e=>E(e.message))},[]);
 async function erase(){if(busy)return;B(true);E('');try{const r=await fetch('/api/reset-workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:data.id,version:data.version})});const v=await r.json();if(!r.ok)throw Error(v.error||'Reset failed.');try{sessionStorage.removeItem('formworks.company-profile');sessionStorage.removeItem('formworks.registration.v1')}catch{}window.location.replace('/register')}catch(e:any){E(e.message);B(false)}}
 return <main className="onboard"><section className="onintro"><div className="brand"><span className="brandmark">F</span>Formworks</div><h1>Start fresh</h1></section><section className="onform"><h2>Reset company workspace</h2>
 {data.state==='loading'&&<p>Checking ownership…</p>}
 {data.state==='verify'&&<a className="btn" href="/signin-with-chatgpt?return_to=%2Freset-workspace" target="_top">Verify company owner</a>}
 {data.state==='empty'&&<p>No workspace owned by this account. <a href="/register">Register a company</a></p>}
 {data.state==='ready'&&<><p>Permanently delete <strong>{data.company}</strong>, including its employees, clients, invoices and payroll. You can then register again with this account.</p><button disabled={busy} className="btn" onClick={erase}>{busy?'Clearing workspace…':'Delete workspace and register again'}</button></>}
 {error&&<p role="alert">{error} <a href="/reset-workspace">Reload</a></p>}</section></main>;
}
