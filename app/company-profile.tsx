'use client';
import {useRef,useState} from 'react';
import {logo} from './profile-image';
import './company-profile.css';

type Values=Record<string,string>;
const groups=[
 {name:'Business details',fields:[['name','Company name'],['legalName','Registered legal name'],['industry','Industry'],['registrationNumber','Business registration number']]},
 {name:'Contact & office',fields:[['email','Company email'],['phone','Business phone'],['website','Website'],['address','Office address'],['branch','Primary office'],['admin','Administrator name']]}
];
const limits:Record<string,number>={phone:40,website:250,registrationNumber:80};
export default function CompanyProfile({company,busy,save}:{company:Values,busy:boolean,save:(v:Values)=>Promise<unknown>}){
 const [draft,setDraft]=useState<Values|null>(null),[processing,setProcessing]=useState(false),[message,setMessage]=useState('');
 const picker=useRef<HTMLInputElement>(null);
 const value=draft||company;
 const change=(key:string,text:string)=>setDraft(previous=>previous&&({...previous,[key]:text}));
 const initials=(value.name||'Company').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
 return <section className="profile-sheet"><header className="profile-heading">
 <div className="profile-avatar">{value.image?<img src={value.image} alt="Company profile"/>:initials}</div>
 <div><small>Company profile</small><h2>{value.name||'Your company'}</h2><p>{[value.industry,value.branch&&value.branch+' office'].filter(Boolean).join(' · ')}</p></div>
 {!draft&&<button className="btn secondary" onClick={()=>{setDraft({...company});setMessage('')}}>Edit profile</button>}</header>
 {draft?<form className="profile-body" onSubmit={async e=>{e.preventDefault();if(await save(draft))setDraft(null);else setMessage('Your changes could not be saved. Check the details and try again.')}}>
 <div className="profile-upload"><button className="btn secondary" type="button" disabled={processing||busy} onClick={()=>picker.current?.click()}>{processing?'Preparing image…':draft.image?'Replace image':'Upload profile image'}</button>
 {draft.image&&<button className="link" type="button" onClick={()=>change('image','')}>Remove image</button>}<small>PNG, JPG or WebP · up to 8 MB</small>
 <input hidden type="file" ref={picker} accept="image/png,image/jpeg,image/webp" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setProcessing(true);setMessage('');try{if(file.size>8*1024*1024)throw Error('Choose an image under 8 MB.');change('image',await logo(file))}catch(err){setMessage(err instanceof Error?err.message:'Unable to load this image.')}finally{setProcessing(false)}}}/></div>
 {groups.map(g=><fieldset key={g.name}><legend>{g.name}</legend><div className="profile-grid">{g.fields.map(([key,label])=><label className="field" key={key}>{label}{key==='branch'?<select value={draft.branch||''} onChange={e=>change(key,e.target.value)} required><option value="">Select office</option><option>Dubai</option><option>Kerala</option></select>:<input value={draft[key]||''} required={['name','email','address','admin'].includes(key)} type={key==='website'?'url':key==='email'?'email':key==='phone'?'tel':'text'} maxLength={limits[key]||160} placeholder={key==='website'?'https://example.com':undefined} onChange={e=>change(key,e.target.value)}/>}</label>)}</div></fieldset>)}
 <label className="field">About the company<textarea rows={3} maxLength={1000} value={draft.about||''} onChange={e=>change('about',e.target.value)}/></label>
 {message&&<p role="alert">{message}</p>}<footer><button className="btn secondary" type="button" disabled={processing||busy} onClick={()=>setDraft(null)}>Cancel</button><button className="btn" disabled={processing||busy}>{busy?'Saving…':'Save profile'}</button></footer></form>:
 <div className="profile-body">{value.about&&<p className="profile-about">{value.about}</p>}<div className="profile-columns">{groups.map(g=><section key={g.name}><h3>{g.name}</h3><dl>{g.fields.filter(([key])=>key!=='name'&&value[key]).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{value[key]}</dd></div>)}</dl>{g.name==='Business details'&&!g.fields.slice(1).some(([key])=>value[key])&&<p>Add your legal name, industry and registration details in Edit profile.</p>}</section>)}</div></div>}</section>
}
