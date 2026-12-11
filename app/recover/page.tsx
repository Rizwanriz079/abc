'use client';
import React,{useEffect,useState} from 'react';
export default function Recovery(){
 const [data,set]=useState<any>({state:'loading'}),[error,E]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/recover',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(live)set(v)}).catch(()=>{if(live)E('Unable to check this account. Refresh to retry.')});return()=>{live=false}},[]);
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);if(f.get('password')!==f.get('confirm')){E('Enter the same password in both fields.');return}B(true);E('');
 try{const r=await fetch('/api/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:f.get('password')})});const v=await r.json();if(!r.ok)throw Error(v.error||'Unable to save the password.');set(v)}catch(e:any){E(e.message)}finally{B(false)}}
 return <main className="onboard"><section className="onintro"><div className="brand"><span className="brandmark">F</span>Formworks</div><h1>Account recovery</h1></section><section className="onform">
 {data.state==='loading'&&<p>Checking your account…</p>}
 {data.state==='verify'&&<><h2>Verify your account</h2><p>Continue with the ChatGPT account used to register your company.</p><a className="btn" href="/signin-with-chatgpt?return_to=%2Frecover" target="_top">Verify with ChatGPT</a></>}
 {data.state==='unmatched'&&<><h2>No company owner account found</h2><p>Use the original company owner's ChatGPT account to recover access. New companies can register below. Staff can ask their Super Admin for a password reset.</p><a href="/signout-with-chatgpt?return_to=%2Frecover" target="_top">Switch account</a></>}
 {data.state==='ready'&&<><h2>Reset your admin password</h2><p>{data.company} · Sign-in email <strong>{data.email}</strong></p><form onSubmit={save}><div className="fields">{[['password','New password · 12 or more characters'],['confirm','Confirm new password']].map(([name,label])=><label className="field" key={name}>{label}<input required name={name} type="password" minLength={12} maxLength={128} autoComplete="new-password"/></label>)}</div><button className="btn" disabled={busy}>{busy?'Saving…':'Save new password'}</button></form></>}
 {data.state==='done'&&<><h2>Password updated</h2><p>Choose Admin / Manager and sign in with <strong>{data.email}</strong> and your new password.</p></>}
 {error&&<p role="alert">{error}</p>}<p><a href="/login">Go to login</a> · <a href="/register">Register a company</a></p></section></main>
}
