'use client';
import React,{useState} from 'react';

const steps=[
 {tab:'Sales pipeline',status:'Proposal',hint:'The client has agreed to two posts and one reel. Mark the opportunity Won to create the client.',action:'Mark opportunity Won'},
 {tab:'Quotes & invoices',status:'Awaiting quotation',hint:'Record acceptance once the client approves the scope and price.',action:'Record quotation acceptance'},
 {tab:'Quotes & invoices',status:'Awaiting advance',hint:'The client has paid the agreed 50% advance. Record the receipt to release the project to Operations.',action:'Record sample advance'},
 {tab:'Content & delivery',status:'Awaiting operations',hint:'Assign posts to the Designer and the reel to the Video Editor. In your workspace, Operations can choose employees or auto-select by role.',action:'Assign sample work'},
 {tab:'My work',status:'Active',hint:'Mira sees the two posts on her dashboard. Arun sees the reel on his. The Super Admin can follow all three in Team work.',action:'Restart demo'}
];
export default function PracticeClient({branch='Dubai'}:{branch?:string}){
 const [position,setPosition]=useState(0);
 const step=steps[position],kerala=branch==='Kerala';
 return <details className="practice"><summary>Try a sample client</summary>
  <div className="practice-body"><small>Practice only · {branch} · Step {position+1} of {steps.length}</small>
  <h3>Palm House Studio</h3><p>Social media management · {kerala?'INR 20,000':'AED 2,000'}</p>
  <div aria-live="polite"><strong>{step.tab} · {step.status}</strong><p>{step.hint}</p>
  {position>=2&&<p>Sample advance · {kerala?'INR 10,000':'AED 1,000'} · {position>=3?'Received':'Due'}</p>}
  {position>=3&&<ul><li>Product introduction post · {position===4?'Mira, Designer':'Staff needed'}</li><li>Behind-the-scenes post · {position===4?'Mira, Designer':'Staff needed'}</li><li>Studio tour reel · {position===4?'Arun, Video Editor':'Staff needed'}</li></ul>}</div>
  <button type="button" className="btn secondary" onClick={()=>setPosition((position+1)%steps.length)}>{step.action}</button></div></details>
}
