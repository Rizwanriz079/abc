import React from 'react';
import { createRoot } from 'react-dom/client';
import Workspace from '../app/workspace';
import '../app/base.css';
import '../app/components.css';
import '../app/agency.css';
import './preview.css';

const access = ['sales', 'research', 'documents', 'delivery', 'clients', 'finance',
  'stock', 'people', 'campaigns', 'partners', 'reports'];

function studio(region: string) {
  return {
    person: { id: 'preview', employeeCode: 'PREVIEW', name: 'Preview visitor', role: 'Super Admin', branch: region },
    region, access, company: { name: 'Read-only workspace preview', branch: region },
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
  if (request.method === 'GET' && url.pathname === '/api/studio') {
    return Response.json(studio(url.searchParams.get('branch') === 'Kerala' ? 'Kerala' : 'Dubai'));
  }
  return Response.json({ error: 'This preview is read-only. Saving changes requires a live workspace.' }, { status: 405 });
};

createRoot(document.getElementById('root')!).render(<Workspace />);
