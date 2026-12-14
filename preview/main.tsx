import React from 'react';
import { createRoot } from 'react-dom/client';
import Workspace from '../app/workspace';
import '../app/base.css';
import '../app/components.css';
import '../app/agency.css';
import DemoAccess, { signedInCompany, endDemo } from './demo-access';

const access = ['sales', 'research', 'documents', 'delivery', 'clients', 'finance',
  'stock', 'people', 'campaigns', 'partners', 'reports'];

function studio(region: string, company: NonNullable<ReturnType<typeof signedInCompany>>) {
  return {
    person: { id: 'preview', employeeCode: 'PREVIEW', name: 'Demo admin', role: 'Super Admin', branch: region },
    region, access, company: { name: company.name, branch: region },
    workflows: [], attendance: [], pay: [], myAttendance: [], myPay: [],
    calendar: [], salesTeam: [], leads: [], tasks: [],
    partnerships: { partners: [], clients: [], leads: [], agreements: [], bookings: [], fees: [] }
  };
}

// Only the public preview loads this adapter. It never connects to a workspace API.
const networkFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return networkFetch(input, init);
  if (request.method === 'POST' && url.pathname === '/api/staff-login' && (await request.json()).logout) {
    endDemo();
    return Response.json({ ok: true });
  }
  const company = signedInCompany();
  if (!company) return Response.json({ error: 'Sign in to your demo.' }, { status: 401 });
  if (request.method === 'GET' && url.pathname === '/api/studio') {
    return Response.json(studio(url.searchParams.get('branch') || company.branch, company));
  }
  return Response.json({ error: 'This preview is read-only. Saving changes requires a live workspace.' }, { status: 405 });
};

const route = location.pathname.replace(/\/$/, '');
const root = createRoot(document.getElementById('root')!);
if (route === '/workspace' && signedInCompany()) {
  root.render(<><div role="status" style={{textAlign:'center', padding:6}}>Demo workspace · Read-only</div><Workspace /></>);
} else {
  root.render(<DemoAccess register={route === '/register' || (route === '' && !signedInCompany())} />);
}
