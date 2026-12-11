'use client';
import {logo} from './profile-image';
import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,FileText,ImagePlus,Mail,MessageCircle,Palette,Plus,Printer,Trash2} from 'lucide-react';
import './documents.css';

type Row=Record<string,any>;
type Run=(action:string,fields:Row,key?:string)=>Promise<boolean|void>;
type Item={description:string;qty:number|string;rate:number|string};
const finance=['Super Admin','Finance','Finance Manager'];
const defaultBrand={theme:'Studio',accent:'#6244c6',headerLogo:'',footerLogo:'',signature:'',signer:'',footer:''};
const rounded=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
const amount=(r:Item)=>rounded((Number(r.qty)||0)*(Number(r.rate)||0));
const total=(items:Item[])=>rounded(items.reduce((n,i)=>n+amount(i),0));
const pretty=(n:number,c:string)=>new Intl.NumberFormat(c==='INR'?'en-IN':'en-GB',{style:'currency',currency:c,currencyDisplay:'code'}).format(n||0);
const date=(v:string)=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('en-GB',{year:'numeric',month:'short',day:'2-digit'}):'';
const today=()=>{const n=new Date();n.setMinutes(n.getMinutes()-n.getTimezoneOffset());return n.toISOString().slice(0,10)};
const initial=(type:string)=>({type,client:'',items:[{description:'',qty:1,rate:''}],terms:'',advance:0,posts:0,reels:0,weeks:1,platforms:'',start:today(),reportDays:7,contact:'',phone:''});
function Field({title,children}:{title:string;children:React.ReactNode}){return <label className="fwdoc-field"><span>{title}</span>{children}</label>}
function Paper({doc,client,company,brand,currency,agreement=false}:{doc:Row;client:string;company:Row;brand:Row;currency:string;agreement?:boolean}){
 const style={...defaultBrand,...brand},ccy=(n:number)=>pretty(n,currency),title=agreement?'Service agreement':doc.type;
 return <article className={'fwdoc-paper theme-'+String(style.theme).toLowerCase()} style={{'--paper-accent':/^#[\da-f]{6}$/i.test(style.accent)?style.accent:defaultBrand.accent} as React.CSSProperties}>
  <header><div>{style.headerLogo&&<img className="fwdoc-logo" src={style.headerLogo} alt="Company logo"/>}<h3>{company.name||'Agency studio'}</h3><p>{company.address}</p><p>{company.email}</p></div><div className="fwdoc-title"><small>{doc.number||'Preview'}</small><h2>{title}</h2><p>{date(doc.issued||doc.date)}</p></div></header>
  <section className="fwdoc-to"><div><small>{agreement?'Agreement with':doc.type==='Invoice'?'Bill to':'Prepared for'}</small><h3>{client}</h3><p>{doc.contact}</p><p>{doc.phone}</p></div><div><small>Currency</small><b>{currency}</b></div></section>
  {doc.scopeNotes&&<section className="fwdoc-copy"><h4>Goal and scope</h4><p>{doc.scopeNotes}</p></section>}
  <table><thead><tr>{['Description','Qty','Rate','Amount'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{(doc.items||[]).map((i:Item,k:number)=><tr key={k}><td>{i.description}</td><td>{i.qty}</td><td>{ccy(Number(i.rate))}</td><td>{ccy(amount(i))}</td></tr>)}</tbody></table>
  <div className="fwdoc-sum"><span>Total</span><b>{ccy(doc.total??total(doc.items||[]))}</b></div>
  {Number(doc.advance)>0&&<div className="fwdoc-small-sum"><span>Agreed advance</span><b>{ccy(doc.advance)}</b></div>}
  {(doc.billing||doc.paymentNotes)&&<section className="fwdoc-copy"><h4>Payment schedule</h4><p>{[doc.billing,doc.paymentNotes].filter(Boolean).join(' · ')}</p></section>}
  {(doc.posts>0||doc.reels>0||doc.platforms)&&<section className="fwdoc-copy"><h4>Campaign package</h4><p>{doc.posts||0} posts and {doc.reels||0} reels per week · {doc.weeks} weeks · {doc.platforms}</p><p>Start {date(doc.start)}</p></section>}
  {(doc.posts>0||doc.reels>0||doc.platforms||doc.reportNotes||doc.includeReporting)&&<section className="fwdoc-copy"><h4>Client reporting</h4><p>Every {doc.reportDays||7} days</p><p>{doc.reportNotes}</p></section>}
  {doc.terms&&<section className="fwdoc-copy"><h4>Terms &amp; conditions</h4><p>{doc.terms}</p></section>}
  {(style.signature||style.signer)&&<section className="fwdoc-sign">{style.signature&&<img src={style.signature} alt="Authorised signature"/>}<b>{style.signer||'Authorised signatory'}</b></section>}
  <footer>{style.footerLogo&&<img src={style.footerLogo} alt="Footer logo"/>}<span>{style.footer||company.name}</span><span>{doc.number}</span></footer>
 </article>
}
function Editor({row,clients,currency,busy,save,cancel,company,brand}:{company:Row;brand:Row;row:Row;clients:Row[];currency:string;busy:boolean;save:(f:Row)=>void;cancel:()=>void}){
 const [f,set]=useState<Row>({...row,items:row.items.map((i:Item)=>({...i}))});const patch=(k:string,v:any)=>set(old=>({...old,[k]:v}));
 const items:Item[]=f.items,price=total(items),filtered=clients.filter(c=>f.type!=='Invoice'||c.phase==='Project');
 const change=(k:number,key:keyof Item,v:string)=>patch('items',items.map((r,j)=>j===k?{...r,[key]:v}:r));
 const selected=clients.find(c=>c.id===f.client);
 return <div className="fwdoc-compose"><form className="panel fwdoc-form" onSubmit={e=>{e.preventDefault();save({...f,items:JSON.stringify(items.map(i=>({...i,qty:Number(i.qty),rate:Number(i.rate)})))});}}>
  <div className="fwdoc-head"><h2>{f.revises?'Revise':f.id?'Edit':'New'} {f.type.toLowerCase()}</h2><span className="fwdoc-status">Draft</span></div>
  <Field title={f.type==='Invoice'?'Client':'Client or sales opportunity'}><select required disabled={!!f.revises} value={f.client} onChange={e=>patch('client',e.target.value)}><option value="">Select recipient</option>{filtered.map(c=><option key={c.id} value={c.id}>{c.name} · {c.phase}</option>)}</select></Field>
  {selected?.phase==='Opportunity'&&<p className="fwdoc-note">This quotation follows the opportunity into its client project when Sales marks it Won.</p>}
  <div className="fwdoc-fields"><Field title="Client email"><input type="email" maxLength={200} value={f.contact} onChange={e=>patch('contact',e.target.value)}/></Field><Field title="WhatsApp phone with country code"><input type="tel" maxLength={30} value={f.phone} onChange={e=>patch('phone',e.target.value)}/></Field></div>
  {f.type==='Quotation'&&<Field title="Campaign goal and scope"><textarea maxLength={1500} rows={3} value={f.scopeNotes||''} onChange={e=>patch('scopeNotes',e.target.value)} placeholder="What will you deliver? Include channels, client approvals and whether the client pays ad spend separately."/></Field>}
  <div className="fwdoc-head fwdoc-rule"><h3>Line items</h3><button className="link" type="button" disabled={items.length>=60} onClick={()=>patch('items',[...items,{description:'',qty:1,rate:''}])}><Plus size={14}/> Add item</button></div>
  {items.map((i,k)=><div className="fwdoc-line" key={k}><Field title="Description"><input required maxLength={250} value={i.description} onChange={e=>change(k,'description',e.target.value)}/></Field><Field title="Qty"><input required type="number" min=".01" step=".01" value={i.qty} onChange={e=>change(k,'qty',e.target.value)}/></Field><Field title={'Rate · '+currency}><input required type="number" min="0" step=".01" value={i.rate} onChange={e=>change(k,'rate',e.target.value)}/></Field><button type="button" className="fwdoc-remove" aria-label={'Remove line '+(k+1)} disabled={items.length===1} onClick={()=>patch('items',items.filter((_,j)=>j!==k))}><Trash2 size={15}/></button></div>)}
  <div className="fwdoc-draft-total"><span>Document total</span><b>{pretty(price,currency)}</b></div>
  <div className="fwdoc-fields"><Field title={'Agreed advance · '+currency}><input type="number" min="0" max={price} step=".01" value={f.advance} onChange={e=>patch('advance',e.target.value)}/></Field><Field title="Service start"><input type="date" value={f.start} onChange={e=>patch('start',e.target.value)}/></Field></div>
  {f.type==='Quotation'&&<div className="fwdoc-fields"><Field title="Payment schedule"><select value={f.billing||''} onChange={e=>patch('billing',e.target.value)}><option value="">Choose if agreed</option>{['One-time','Weekly','Monthly','By milestone'].map(v=><option key={v}>{v}</option>)}</select></Field><Field title="Instalments and due dates"><input value={f.paymentNotes||''} maxLength={750} onChange={e=>patch('paymentNotes',e.target.value)} placeholder="e.g. 50% on acceptance, balance on delivery"/></Field></div>}
  <details className="fwdoc-details"><summary>Content deliverables and reporting</summary><div className="fwdoc-fields">
   {([['posts','Posts per week',0,14],['reels','Reels per week',0,14],['weeks','Package duration in weeks',1,52]] as const).map(([key,label,min,max])=><Field key={key} title={label}><input type="number" min={min} max={max} step="1" value={f[key]} onChange={e=>patch(key,e.target.value)}/></Field>)}
   <Field title="Reporting frequency"><select value={f.includeReporting||f.posts>0||f.reels>0||f.platforms||f.reportNotes?f.reportDays:''} onChange={e=>{const value=e.target.value;set(old=>({...old,reportDays:value||7,includeReporting:!!value}))}}><option value="" disabled>Choose frequency</option>{[2,3,7,14,30].map(n=><option key={n} value={n}>Every {n} days</option>)}</select></Field><Field title="Publishing platforms"><input maxLength={250} value={f.platforms} onChange={e=>patch('platforms',e.target.value)} placeholder="Instagram, Facebook"/></Field><Field title="What will the report cover?"><textarea value={f.reportNotes||''} maxLength={750} onChange={e=>patch('reportNotes',e.target.value)} placeholder="e.g. Leads, cost per lead and next month’s actions"/></Field></div></details>
  <Field title="Terms and conditions"><textarea maxLength={3000} rows={4} value={f.terms} onChange={e=>patch('terms',e.target.value)}/></Field>
  <div className="actions"><button type="button" className="btn secondary" onClick={cancel}>Cancel</button><button className="btn" disabled={busy||!filtered.length}>Save draft</button></div>{!filtered.length&&<p className="muted">Add a client{f.type==='Quotation'?' or opportunity':''} before saving.</p>}
 </form><aside className="fwdoc-live"><h3>Client preview</h3>{!brand.headerLogo&&<p className="fwdoc-note">A Super Admin can add the company logo under Quotes &amp; invoices → Branding.</p>}<Paper doc={{...f,date:f.date||today(),total:price}} client={selected?.name||'Client name'} company={company} brand={brand} currency={currency}/></aside></div>
}
function Branding({brand,company,currency,save,busy}:{brand:Row;company:Row;currency:string;save:(b:Row)=>void;busy:boolean}){
 const [b,B]=useState<Row>({...defaultBrand,...brand}),[upload,U]=useState(false),[error,E]=useState('');const patch=(k:string,v:string)=>B(old=>({...old,[k]:v}));
 return <div className="fwdoc-brand-grid"><form className="panel fwdoc-form" onSubmit={e=>{e.preventDefault();save(b);}}><h2>Document branding</h2><div className="fwdoc-fields"><Field title="Layout"><select value={b.theme} onChange={e=>patch('theme',e.target.value)}>{['Studio','Editorial','Minimal','Executive','Ledger','Architect','Letterhead'].map(x=><option key={x}>{x}</option>)}</select></Field><Field title="Accent colour"><input type="color" value={b.accent} onChange={e=>patch('accent',e.target.value)}/></Field></div>
  {[['headerLogo','Header logo'],['footerLogo','Footer logo'],['signature','Authorised signature']].map(([key,title])=><div key={key} className="fwdoc-upload">{b[key]?<img src={b[key]} alt={title}/>:<ImagePlus size={19}/>}<Field title={title}><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||upload} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;U(true);E('');try{patch(key,await logo(f));}catch(ex){E(ex instanceof Error?ex.message:'Unable to read image.');}finally{U(false);}}}/></Field>{b[key]&&<button type="button" className="link" onClick={()=>patch(key,'')}>Remove</button>}</div>)}
  <Field title="Signatory name and title"><input value={b.signer} maxLength={250} onChange={e=>patch('signer',e.target.value)}/></Field><Field title="Footer text"><textarea value={b.footer} maxLength={1000} onChange={e=>patch('footer',e.target.value)}/></Field>{error&&<p role="alert">{error}</p>}<button className="btn" disabled={busy||upload}>{upload?'Preparing image…':'Save branding'}</button></form>
  <section><h3 className="fwdoc-preview-label">Brand preview</h3><Paper doc={{type:'Quotation',number:'Preview',items:[{description:'Campaign production',qty:1,rate:1000}]}} company={company} currency={currency} brand={b} client="Sample client"/></section></div>
}
export default function Documents({d,run}:{d:Row;run:Run}){
 const docs:Row[]=d.documents||[],clients:Row[]=d.docClients||[],company=d.company||{},brand=d.brand||{},role=d.person?.role;
 const canInvoice=finance.includes(role),currency=d.region==='Kerala'?'INR':'AED';
 const [mode,M]=useState('register'),[id,I]=useState(''),[edit,F]=useState<Row|null>(null),[kind,K]=useState('All'),[search,Q]=useState('');
 const [agreement,A]=useState(false),[mounted,H]=useState(false),[busy,B]=useState(false),[confirm,C]=useState('');
 const [payment,Pay]=useState(false);
 const lock=useRef(false), pending=useRef<{ids:Set<string>;type:string;client:string;revises?:string}|null>(null);
 useEffect(()=>{H(true);},[]);
 useEffect(()=>{const t=pending.current;if(!t)return;const fresh=docs.find(x=>!t.ids.has(x.id)&&x.type===t.type&&x.client===t.client&&x.revises===t.revises);if(fresh){pending.current=null;I(fresh.id);M('preview');C('');A(false);}},[d.documents]);
 function navigate(to:string){C('');A(false);Pay(false);M(to);}
 async function write(action:string,fields:Row,success?:()=>void){
  if(lock.current)return;lock.current=true;B(true);try{const ok=await run(action,fields);if(ok===true)success?.();else pending.current=null;}finally{B(false);lock.current=false;}
 }
 function start(type:string){F(initial(type));navigate('edit');}
 function save(f:Row){
  if(!f.id)pending.current={ids:new Set(docs.map(x=>x.id)),type:f.type,client:f.client,revises:f.revises};
  void write('documentSave',f,()=>{if(f.id){I(f.id);navigate('preview');}});
 }
 const doc=docs.find(x=>x.id===id),client=clients.find(c=>c.id===doc?.client);
 const nextVersion=doc&&docs.find(x=>x.revises===doc.id);
 function editDraft(row:Row){I(row.id);F({...initial(row.type),...row});navigate('edit');}
 function revise(row:Row){I(row.id);F({...initial('Quotation'),...row,id:undefined,revises:row.id});navigate('edit');}
 const recipient=doc?.clientName||client?.name||'Client';
 const linked=doc?.invoice&&docs.find(x=>x.id===doc.invoice),isAccepted=doc?.type==='Quotation'&&doc?.status==='Accepted';
 const sheet=doc&&<Paper doc={doc} company={doc.company||company} brand={doc.brand||brand} client={recipient} currency={currency} agreement={agreement&&isAccepted}/>;
 const title=isAccepted&&agreement?'Service agreement':doc?.type;
 const share=doc?[(doc.company?.name||company.name||'Agency studio')+' · '+title+' '+doc.number,'Prepared for '+recipient,doc.scopeNotes||'',...doc.items.map((i:Item)=>i.description+' × '+i.qty+' — '+pretty(amount(i),currency)), 'Total: '+pretty(doc.total,currency),...(doc.advance?['Agreed advance: '+pretty(doc.advance,currency)]:[]),[doc.billing,doc.paymentNotes].filter(Boolean).join(' · '),...(doc.includeReporting||doc.reportNotes||doc.posts||doc.reels||doc.platforms?['Report every '+(doc.reportDays||7)+' days',doc.reportNotes||'']:[]),doc.terms||''].filter(Boolean).join('\n'):'';
 function print(){const old=document.title;document.title=[title,doc?.number,recipient].join(' - ');const restore=()=>{document.title=old;window.removeEventListener('afterprint',restore);};window.addEventListener('afterprint',restore);window.print();}
 function transact(){if(!doc)return;if(confirm==='documentInvoice')pending.current={ids:new Set(docs.map(x=>x.id)),type:'Invoice',client:doc.client};void write(confirm,{id:doc.id},()=>C(''));}
 const actions:Record<string,[string,string]>={documentIssue:['Issue '+doc?.type?.toLowerCase(),doc?.type==='Invoice'?'Issue this invoice and post its amount to receivables?':'Issue this quotation with the prices and terms shown?'],documentAccept:['Record acceptance','Confirm that the client has accepted this quotation.'],documentInvoice:['Create draft invoice','Create an invoice with the accepted scope and prices?']};
 const visible=docs.filter(x=>(kind==='All'||x.type===kind)&&[x.number,x.clientName,x.status].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <div className="fwdoc">
 {mode!=='register'&&<button className="link fwdoc-back" onClick={()=>{pending.current=null;navigate('register');}}><ArrowLeft size={15}/> Document register</button>}
 {mode==='register'&&<section className="panel"><div className="fwdoc-head"><div><h2>Document register</h2><small>{d.region} · {docs.length} {docs.length===1?'document':'documents'}</small></div><div className="actions">{role==='Super Admin'&&<button className="btn secondary" onClick={()=>navigate('brand')}><Palette size={15}/> Branding</button>}{canInvoice&&<button className="btn secondary" onClick={()=>start('Invoice')}><Plus size={15}/> Invoice</button>}<button className="btn" onClick={()=>start('Quotation')}><Plus size={15}/> Quotation</button></div></div>
 <div className="fwdoc-filter"><div>{['All','Quotation','Invoice'].filter(x=>x!=='Invoice'||canInvoice).map(x=><button key={x} aria-pressed={kind===x} onClick={()=>K(x)}>{x==='All'?'All documents':x+'s'}</button>)}</div><input aria-label="Search documents" placeholder="Search number, client or status" value={search} onChange={e=>Q(e.target.value)}/></div>
 {visible.length?<div className="tablewrap"><table><thead><tr>{['Document','Client','Status','Total','Action'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visible.map(x=><tr key={x.id}><td><b>{x.number}</b><small className="fwdoc-sub">{x.type}</small></td><td>{x.clientName}</td><td><span className={'fwdoc-status '+x.status}>{x.status}</span></td><td>{pretty(x.total,currency)}</td><td><button className="link" onClick={()=>{I(x.id);navigate('preview');}}>Open</button>{x.type==='Quotation'&&x.status==='Draft'&&<button className="link" onClick={()=>editDraft(x)}>Edit draft</button>}</td></tr>)}</tbody></table></div>:<div className="fwdoc-empty"><FileText size={23}/><h3>{docs.length?'No matching documents':'No documents yet'}</h3><p>{docs.length?'Try a different search.':'Create a quotation for a client or an open opportunity.'}</p></div>}</section>}
 {mode==='edit'&&edit&&<Editor company={company} brand={brand} key={edit.id||edit.type} row={edit} clients={clients} currency={currency} busy={busy} save={save} cancel={()=>navigate(edit.id||edit.revises?'preview':'register')}/>}
 {mode==='brand'&&role==='Super Admin'&&<Branding brand={brand} company={company} currency={currency} busy={busy} save={b=>{void write('brandSave',b,()=>navigate('register'));}}/>}
 {mode==='preview'&&doc&&<><section className="panel fwdoc-head"><div><h2>{doc.number}</h2><span className={'fwdoc-status '+doc.status}>{doc.status}</span></div><div className="actions">
 {doc.status==='Draft'&&<><button className="btn secondary" onClick={()=>{F({...initial(doc.type),...doc});navigate('edit');}}>Edit draft</button><button className="btn" onClick={()=>C('documentIssue')}>Issue {doc.type.toLowerCase()}</button></>}
 {doc.revises&&<button className="link" onClick={()=>{I(doc.revises);navigate('preview');}}>Previous version</button>}
 {nextVersion&&<button className="link" onClick={()=>{I(nextVersion.id);navigate('preview');}}>Open {nextVersion.number}</button>}
 {doc.type==='Quotation'&&doc.status==='Issued'&&!nextVersion&&<button className="btn secondary" onClick={()=>revise(doc)}>Revise quotation</button>}
 {doc.type==='Quotation'&&doc.status==='Issued'&&<button className="btn" onClick={()=>C('documentAccept')}>Record acceptance</button>}
 {isAccepted&&<button className="btn secondary" aria-pressed={agreement} onClick={()=>A(!agreement)}>{agreement?'Show quotation':'Service agreement'}</button>}
 {isAccepted&&canInvoice&&client?.phase==='Project'&&<><button className="btn secondary" onClick={()=>Pay(!payment)}>Record advance</button>{linked?<button className="btn" onClick={()=>{I(linked.id);navigate('preview');}}>Open invoice</button>:<button className="btn" onClick={()=>C('documentInvoice')}>Convert to invoice</button>}</>}
 <button className="btn secondary" onClick={print}><Printer size={15}/> Print / Save PDF</button></div></section>
 {client?.phase==='Opportunity'&&<p className="fwdoc-note">This quotation is linked to an open opportunity. Mark it Won to create the project and record an advance.</p>}
 {confirm&&<section className="panel fwdoc-head"><p>{actions[confirm][1]}</p><div className="actions"><button className="btn secondary" disabled={busy} onClick={()=>C('')}>Cancel</button><button className="btn" disabled={busy} onClick={transact}>{actions[confirm][0]}</button></div></section>}
 {isAccepted&&canInvoice&&client?.phase==='Project'&&<section className="panel fwdoc-form"><div className="fwdoc-head"><h3>Advance receipts</h3><span>{pretty(client.received||0,currency)} received · {pretty(doc.advance,currency)} agreed</span></div>
 {client.receipts?.length>0&&<div className="tablewrap"><table><thead><tr><th>Date</th><th>Reference</th><th>Amount</th></tr></thead><tbody>{client.receipts.map((r:Row)=><tr key={r.id||r.ref}><td>{date(r.date)}</td><td>{r.ref}</td><td>{pretty(r.amount,currency)}</td></tr>)}</tbody></table></div>}
 {payment&&<form className="fwdoc-fields" onSubmit={e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));void write('advanceReceipt',{...fields,client:doc.client},()=>Pay(false));}}><Field title={'Amount received · '+currency}><input required name="amount" type="number" min=".01" step=".01" max={rounded(doc.total-(client.received||0))}/></Field><Field title="Receipt reference"><input required name="reference" maxLength={250}/></Field><button className="btn" disabled={busy}>Post advance receipt</button></form>}</section>}
 <div className="fwdoc-preview"><div>{sheet}</div><aside className="panel fwdoc-share"><h3>Share with client</h3><p>Open a message draft and attach the saved PDF before sending.</p><a className="btn secondary" href={'mailto:'+encodeURIComponent(doc.contact||'')+'?subject='+encodeURIComponent(title+' '+doc.number)+'&body='+encodeURIComponent(share)}><Mail size={15}/> Email draft</a><a className="btn secondary" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+String(doc.phone||'').replace(/\D/g,'')+'?text='+encodeURIComponent(share)}><MessageCircle size={15}/> WhatsApp draft</a></aside></div>
 {mounted&&createPortal(<div className="fwdoc-print">{sheet}</div>,document.body)}</>}
 </div>
}
