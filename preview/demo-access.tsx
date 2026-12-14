import React, { useState } from 'react';
import AgencyArt from '../app/agency-art';

type Company = { name: string; email: string; branch: string; salt: string; verifier: string };
const prefix = 'formworks.demo.company.';
const session = 'formworks.demo.active';

function read(email: string): Company | null {
  return JSON.parse(localStorage.getItem(prefix + email) || 'null');
}
export function signedInCompany() {
  const email = sessionStorage.getItem(session);
  return email ? read(email) : null;
}
export function endDemo() { sessionStorage.removeItem(session); }

async function verifier(password: string, salt: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 210000, salt: encoder.encode(salt) }, key, 256);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export default function DemoAccess({ register }: { register: boolean }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim().toLowerCase();
    const password = String(form.get('password'));
    setBusy(true);
    setError('');
    try {
      const existing = read(email);
      if (register) {
        if (existing) throw Error('This demo email is already registered in this browser. Choose Sign in.');
        const name = String(form.get('company')).trim();
        if (!name) throw Error('Enter your company name.');
        const salt = crypto.randomUUID();
        const company: Company = { name, email, branch: String(form.get('branch')), salt, verifier: await verifier(password, salt) };
        localStorage.setItem(prefix + email, JSON.stringify(company));
        endDemo();
        location.assign('/login?registered=1');
      } else {
        if (!existing || await verifier(password, existing.salt) !== existing.verifier) throw Error('Check the demo email and password, or register on this browser first.');
        sessionStorage.setItem(session, email);
        location.assign('/workspace');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open the demo. Allow browser storage and try again.');
      setBusy(false);
    }
  }
  return <main className="onboard"><section className="onintro"><div className="brand"><span className="brandmark">F</span> Formworks</div><h1>Agency workspace</h1><AgencyArt/></section>
    <section className="onform"><div className="step-caption">Formworks demo</div><h2>{register ? 'Register a company' : 'Sign in to your demo'}</h2>
    <p>{!register && new URLSearchParams(location.search).has('registered') ? 'Company registered. Sign in to open your workspace.' : 'Use a demo email and password. This account stays in this browser.'}</p>
    <form onSubmit={submit}><div className="fields">{register && <><label className="field">Company name<input name="company" required maxLength={120}/></label>
    <label className="field">Primary office<select name="branch"><option>Dubai</option><option>Kerala</option></select></label></>}
    <label className="field">Demo admin email<input type="email" name="email" autoComplete="username" required/></label>
    <label className="field">Demo password<input type="password" name="password" minLength={register ? 8 : 1} autoComplete={register ? 'new-password' : 'current-password'} required/>{register && <small>Use at least 8 characters.</small>}</label></div>
    <button className="btn" disabled={busy}>{register ? 'Register company' : 'Sign in'}</button>{error && <p role="alert">{error}</p>}</form>
    <p><a href={register ? '/login' : '/register'}>{register ? 'Already registered? Sign in' : 'Register a company'}</a></p></section></main>;
}
