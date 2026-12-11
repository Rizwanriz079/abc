'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import AgencyArt from '../agency-art';

export default function StaffLogin({registeredCompany=false}:{registeredCompany?:boolean}={}) {
  const [mode, setMode] = useState<'admin' | 'employee' | 'partner'>('admin');
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  const surface = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = surface.current;
    if (!el || paused) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, x = 0, y = 0, travel = 0, previousScroll = window.scrollY;
    function paint() {
      frame = 0;
      if (reduced.matches) return;
      el!.style.setProperty('--motion-x', (x * 36).toFixed(1) + 'px');
      el!.style.setProperty('--motion-y', (y * 24 + Math.sin(travel) * 24).toFixed(1) + 'px');
      el!.style.setProperty('--motion-angle', (x * 8 + Math.sin(travel) * 14).toFixed(1) + 'deg');
    }
    function queue() { if (!frame && !reduced.matches) frame = requestAnimationFrame(paint); }
    function pointer(e: PointerEvent) { x = e.clientX / window.innerWidth * 2 - 1; y = e.clientY / window.innerHeight * 2 - 1; queue(); }
    function wheel(e: WheelEvent) { travel += Math.max(-180, Math.min(180, e.deltaY * (e.deltaMode === 1 ? 16 : 1))) / 260; queue(); }
    function scroll() { const current = window.scrollY; travel += (current - previousScroll) / 400; previousScroll = current; queue(); }
    el.addEventListener('pointermove', pointer, {passive:true});
    el.addEventListener('wheel', wheel, {passive:true});
    window.addEventListener('scroll', scroll, {passive:true});
    return () => { el.removeEventListener('pointermove',pointer); el.removeEventListener('wheel',wheel); window.removeEventListener('scroll',scroll); cancelAnimationFrame(frame); };
  }, [paused]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('role') === 'employee') setMode('employee');
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/staff-login', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({...fields, mode}),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Unable to sign in.');
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      sending.current = false;
      setBusy(false);
    }
  }

  return <main ref={surface} className="onboard login-motion" data-role={mode} data-paused={paused}>
    <div aria-hidden="true" className="login-atmosphere"><AgencyArt/></div>
    <section className="onintro">
      <div className="brand"><span className="brandmark">F</span>Formworks</div>
      <div><div className="eyebrow">Agency workspace</div><h1>Digital marketing<br/>workspace.</h1>
        <p>Manage clients, campaigns and your team in one place.</p></div>

      <button type="button" className="motion-control" aria-label={paused?'Play screen animation':'Pause screen animation'} onClick={()=>setPaused(!paused)}>
        {paused?<Play size={15}/>:<Pause size={15}/>}
      </button>
    </section>
    <section className="onform">
      <div className="step-caption">Formworks workspace</div><h2>{registeredCompany?'Your company is already registered':'Welcome back'}</h2>
      <p>{mode==='admin'?'Managers, including Operations, HR and Finance, sign in with their work email and password.':mode==='partner'?'Use the partner ID and password issued by the agency.':'Use the employee ID issued by your company.'}</p>
      <div className="actions login-roles" role="group" aria-label="Login type">
        {(['admin','employee','partner'] as const).map(role=><button type="button" key={role} disabled={busy} aria-pressed={mode===role}
          onClick={()=>{setMode(role);setError('')}}>{role==='admin'?'Admin / Manager':role==='partner'?'Partner':'Employee'}</button>)}
      </div>
      <form key={mode} onSubmit={signIn} aria-busy={busy}>
        <div className="fields">
          <label className="field">{mode==='admin'?'Admin or manager email':mode==='partner'?'Partner ID':'Employee ID'}<input type={mode==='admin'?'email':'text'} required name="login" autoComplete="username"/></label>
          <label className="field">Password<input required name="password" type="password" autoComplete="current-password"/></label>
        </div>
        <button className="btn" disabled={busy}>{busy&&<span className="login-spinner" aria-hidden="true"/>}{busy?'Signing in…':'Sign in'}</button>
        <p role="alert">{error}</p>
      </form>
      {mode==='admin'&&<p><a href="/recover">Forgot admin email or password?</a></p>}
      {registeredCompany?<details className="registration-help"><summary>Register a different company</summary><p>Continue with the account that will own the new company.</p><a href="/signout-with-chatgpt?return_to=%2Fregister" target="_top">Switch account</a></details>:<a className="company-entry" href="/register">Register a company</a>}
    </section>
  </main>;
}
