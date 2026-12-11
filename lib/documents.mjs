import {accrueReferral} from './partners.mjs';
import {releaseDelivery} from './delivery.mjs';

const finance=['Super Admin','Finance Manager','Finance'];
const sales=[...finance,'Admin','Sales Executive','Sales Manager'];
const check=(ok,message)=>{if(!ok)throw Error(message)};
const uid=()=>crypto.randomUUID();
const timestamp=()=>new Date().toISOString();
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const number=(v,max=1e9)=>{const n=Number(v);check(Number.isFinite(n)&&n>=0&&n<=max,'Enter a valid amount or quantity.');return round(n)};
const integer=(v,max)=>{const n=number(v,max);check(Number.isInteger(n),'Enter whole numbers for the delivery package.');return n};
const text=(v,max=250)=>{const s=String(v??'').trim();check(s.length<=max,'A text field exceeds its limit of '+max+' characters.');return s};
function recipients(s,p,branch){
 const opportunities=(s.opportunities||[]).filter(o=>o.branch===branch&&(p.role!=='Sales Executive'||o.owner===p.id));
 return [...s.clients.filter(c=>c.branch===branch&&(p.role!=='Sales Executive'||opportunities.some(o=>o.client===c.id||o.id===c.opportunity))),...opportunities.filter(o=>!o.client&&o.status!=='Lost')];
}
function campaign(c){return ['Social media management','Full-service marketing','Video production'].includes(c.scope)}
function validatePackage(d,c){
 if(d.type==='Quotation'&&campaign(c))check(d.start&&d.platforms&&d.weeks>0&&(d.posts+d.reels)>0&&d.weeks*(d.posts+d.reels)<=366,'Set the start date, platforms and weekly package of 1–366 total deliverables.');
}
function lines(payload){
 const raw=typeof payload==='string'?JSON.parse(payload):payload;check(Array.isArray(raw)&&raw.length>0&&raw.length<=60,'Add between 1 and 60 line items.');
 return raw.map(i=>{const description=text(i.description),qty=number(i.qty),rate=number(i.rate);check(description&&qty>0,'Give every item a description and a positive quantity.');return {description,qty,rate}});
}
function create(s,c,type,branch){
 const count=1+s.documents.filter(x=>x.type===type).length;
 const doc={id:uid(),client:c.id,clientName:c.name,type,branch,number:(type==='Invoice'?'INV':'QT')+'-'+String(count).padStart(5,'0'),status:'Draft',date:timestamp()};s.documents.unshift(doc);return doc;
}
export function commercialView(s,p,b,d){
 if(!sales.includes(p.role))return;
 const branch=p.role==='Super Admin'?b:p.branch,targets=recipients(s,p,branch);
 if(!d.access.includes('documents'))d.access.push('documents');
 d.docClients=targets.map(c=>({id:c.id,name:c.name,scope:c.scope,phase:s.clients.includes(c)?'Project':'Opportunity',...(finance.includes(p.role)&&s.clients.includes(c)?{received:c.received||0,receipts:c.receipts||[]}: {})}));
 d.documents=(s.documents||[]).filter(x=>x.branch===branch&&targets.some(c=>c.id===x.client)&&(x.type==='Quotation'||finance.includes(p.role))).map(x=>({...x,brand:x.brandId?(s.brands?.[x.brandId]||{}):(s.brand||{}),company:x.company||s.company}));
 d.brand=s.brand||{};
}
export function commercial(s,p,k,f,requestedBranch){
 if(!['documentSave','documentIssue','documentAccept','documentInvoice','brandSave','advanceReceipt'].includes(k))return false;
 const branch=p.role==='Super Admin'?requestedBranch:p.branch;
 check(['Dubai','Kerala'].includes(branch),'Choose a branch.');
 const allow=roles=>check(roles.includes(p.role),'This action requires a different role.');
 allow(sales);s.documents??=[];
 const target=id=>{const c=recipients(s,p,branch).find(c=>c.id===id);check(c,'Client unavailable.');return c};
 const byId=id=>{const doc=s.documents.find(x=>x.id===id&&x.branch===branch);check(doc,'Document unavailable.');target(doc.client);allow(doc.type==='Invoice'?finance:sales);return doc};
 const journal=(debit,credit,desc,amount)=>s.journal.unshift({id:uid(),date:timestamp(),branch,debit,credit,desc,amount});
 if(k==='brandSave'){
  allow(['Super Admin']);const brand={};
  for(const key of ['headerLogo','footerLogo','signature']){const image=f[key]||'';check(!image||(image.length<=30000&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(image)),'Choose a smaller PNG, JPEG or WebP image.');brand[key]=image;}
  check(/^#[a-f\d]{6}$/i.test(f.accent),'Choose a valid brand colour.');
  Object.assign(brand,{theme:text(f.theme,40),accent:f.accent,footer:text(f.footer,1000),signer:text(f.signer)});
  s.brand=brand;s.brandId=uid();(s.brands??={})[s.brandId]=brand;
 }else if(k==='documentSave'){
  check(['Quotation','Invoice'].includes(f.type),'Choose a quotation or invoice.');allow(f.type==='Invoice'?finance:sales);
  const c=target(f.client),existing=f.id?byId(f.id):null;
  check(!existing||(existing.status==='Draft'&&existing.type===f.type),'Only drafts can be edited.');
  if(f.type==='Invoice')check(s.clients.includes(c),'Convert the opportunity to a client before invoicing.');
  const items=lines(f.items),total=number(items.reduce((sum,i)=>sum+round(i.qty*i.rate),0)),advance=number(f.advance||0);check(advance<=total,'Advance exceeds total.');
  const start=text(f.start,10);if(start){const date=new Date(start+'T12:00:00Z');check(/^\d{4}-\d{2}-\d{2}$/.test(start)&&!Number.isNaN(date.valueOf())&&date.toISOString().startsWith(start),'Choose a valid start date.');}
  const values={client:c.id,clientName:c.name,items,total,advance,posts:integer(f.posts||0,14),reels:integer(f.reels||0,14),weeks:integer(f.weeks||1,52),start,platforms:text(f.platforms),reportDays:Number(f.reportDays||7),terms:text(f.terms,3000),phone:text(f.phone,30),contact:text(f.contact)};
  const billing=text(f.billing,30);
  check(['','One-time','Weekly','Monthly','By milestone'].includes(billing),'Choose a payment schedule.');
  Object.assign(values,{billing,includeReporting:f.includeReporting===true,scopeNotes:text(f.scopeNotes,1500),paymentNotes:text(f.paymentNotes,750),reportNotes:text(f.reportNotes,750)});
  check(values.weeks>=1&&[2,3,7,14,30].includes(values.reportDays),'Choose a valid package length and reporting interval.');
  const parentId=existing?existing.revises:f.revises;
  const parent=parentId?byId(parentId):null;
  if(parent){
   check(f.type==='Quotation'&&parent.type==='Quotation'&&parent.status==='Issued'&&parent.client===c.id,'Only an issued quotation for this client can be revised.');
   check(!s.documents.some(x=>x.revises===parent.id&&x.id!==existing?.id),'A revision already exists. Open it in the document register.');
  }
  const draft=existing||create(s,c,f.type,branch);
  if(parent&&!existing){
   draft.revises=parent.id;draft.rootNumber=parent.rootNumber||parent.number;
   draft.revision=(parent.revision||0)+1;draft.number=draft.rootNumber+'-R'+draft.revision;
  }
  Object.assign(draft,values);
 }else if(k==='documentIssue'){
  const doc=byId(f.id),c=target(doc.client);check(doc.status==='Draft'&&doc.items?.length,'Only a saved draft can be issued.');validatePackage(doc,c);
  if(doc.type==='Invoice'){
   check(s.clients.includes(c),'Convert the opportunity to a client before invoicing.');
   const applied=Math.min(doc.total,Math.max(0,round((c.received||0)-(c.applied||0))));
   c.applied=round((c.applied||0)+applied);
   s.bills.unshift({id:doc.id,branch,name:doc.number+' · '+doc.clientName,amount:doc.total,paid:applied,date:timestamp()});
   journal('Receivables','Revenue',doc.number,doc.total);
   if(applied)journal('Customer advances','Receivables',doc.number,applied);
  }
  if(doc.revises){
   const parent=byId(doc.revises);
   check(parent.status==='Issued'&&parent.client===doc.client,'The previous quotation is no longer available for revision.');
   parent.status='Superseded';
  }
  doc.status='Issued';doc.issued=timestamp();doc.company={...s.company};doc.brandId=s.brandId||'default';(s.brands??={}).default??={};
 }else if(k==='documentAccept'){
  const q=byId(f.id),c=target(q.client);check(q.type==='Quotation'&&q.status==='Issued','Choose an issued quotation.');validatePackage(q,c);
  check(!s.documents.some(x=>x.client===c.id&&x.type==='Quotation'&&x.status==='Accepted'),'This client already has an accepted quotation.');
  const pendingRevision=s.documents.find(x=>x.revises===q.id&&x.status==='Draft');
  if(pendingRevision)pendingRevision.status='Withdrawn';
  q.status='Accepted';q.accepted=timestamp();q.acceptedBy=p.id;if(s.clients.includes(c))releaseDelivery(s,c);
 }else if(k==='documentInvoice'){
  allow(finance);const q=byId(f.id),c=target(q.client);
  check(q.type==='Quotation'&&q.status==='Accepted'&&!q.invoice,'Choose an accepted quotation that has not been converted.');
  check(s.clients.includes(c),'Mark the opportunity Won before creating its invoice.');
  const invoice=create(s,c,'Invoice',branch);for(const key of ['items','total','advance','terms','contact','phone','posts','reels','weeks','start','platforms','reportDays','includeReporting','billing','scopeNotes','paymentNotes','reportNotes'])invoice[key]=q[key];
  invoice.items=q.items.map(i=>({...i}));invoice.sourceQuote=q.id;q.invoice=invoice.id;
 }else{
  allow(finance);const c=target(f.client),q=s.documents.find(x=>x.type==='Quotation'&&x.status==='Accepted'&&x.client===c.id);
  check(s.clients.includes(c)&&q,'An accepted client quotation is required.');
  const ids=new Set(s.documents.filter(x=>x.client===c.id&&x.type==='Invoice'&&x.status==='Issued').map(x=>x.id));
  const clientBills=s.bills.filter(bill=>ids.has(bill.id));
  const amount=number(f.amount),reference=text(f.reference);check(reference&&amount>0,'Enter a positive amount and a receipt reference.');
  check(!c.receipts?.some(r=>r.ref===reference),'This receipt reference is already recorded.');
  check(amount<=round(q.total-(c.received||0)-Math.max(0,clientBills.reduce((n,bill)=>n+bill.paid,0)-(c.applied||0))),'Amount exceeds the remaining contract balance.');
  (c.receipts??=[]).push({id:uid(),ref:reference,date:timestamp(),amount,person:p.id});c.received=round((c.received||0)+amount);
  accrueReferral(s,c.id,amount);
  journal('Cash','Customer advances',q.number+' · '+reference,amount);
  let left=amount;
  for(const bill of clientBills){
   const applied=Math.min(left,round(bill.amount-bill.paid));if(applied<=0)continue;
   bill.paid=round(bill.paid+applied);c.applied=round((c.applied||0)+applied);left=round(left-applied);
   journal('Customer advances','Receivables',bill.name+' · '+reference,applied);
   if(!left)break;
  }
  releaseDelivery(s,c);
 }
 return true;
}
