import {dispatchers} from './services.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export const web=c=>['Website development','Website + SEO'].includes(c.scope);
export const social=c=>['Social media management','Full-service marketing'].includes(c.scope);
export function localDay(branch,date=new Date()){return date.toLocaleDateString('en-CA',{timeZone:branch==='Dubai'?'Asia/Dubai':'Asia/Kolkata'})}
function asDate(s){const d=new Date(s+'T12:00:00Z');check(/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(d)&&d.toISOString().startsWith(s),'Choose a valid date.');return d}
export function plusDays(s,n){const d=asDate(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function renewalDate(start,months){const d=asDate(start),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10)}
export function careEvents(c,today){
 const t=c.term;if(!t)return [];
 const out=[];if(today>=t.renew&&!t.resolved)out.push({key:'renew-'+t.start+'-'+t.renew,text:c.name+' · Your service term reached its renewal date on '+t.renew+'. Would you like to continue? Please reply to your account manager.'});
 if(today>=t.renew&&!t.feedback)out.push({key:'feedback-'+t.start+'-'+t.renew,text:c.name+' · How satisfied were you with this service period? Please reply with a rating from 1 to 5 and any comments.'});
 return out;
}
export function dueCare(s,b){let changed=false;for(const c of s.clients.filter(c=>c.branch===b&&c.term)){
 for(const ev of careEvents(c,localDay(b))){c.careAlerts??={};if(c.careAlerts[ev.key])continue;
  for(const e of s.people.filter(e=>dispatchers.includes(e.role)&&(e.branch===b||e.role==='Super Admin')))s.notes.unshift({id:crypto.randomUUID(),person:e.id,text:ev.text,date:new Date().toISOString(),read:false});
  c.careAlerts[ev.key]=true;changed=true;
 }}return changed}
export function careAction(s,p,k,f,b){
 if(!['serviceTerm','resolution','feedback','webIntake','logoTask','launch'].includes(k))return false;
 check(dispatchers.includes(p.role),'Operations access required.');const c=s.clients.find(c=>c.id===f.client&&c.branch===b);check(c,'Client unavailable.');
 const today=localDay(b);
 if(k==='serviceTerm'){check(social(c),'Choose a social media client.');const months=Number(f.months);check([1,2,3].includes(months),'Choose a term.');const start=f.start;
  check(!c.term||c.term.resolved,'Close or renew the current term first.');
  if(c.term){check(start>=c.term.renew,'Choose a start on or after the prior renewal date.');(c.termHistory??=[]).unshift(c.term)}
  c.term={start,months,renew:renewalDate(start,months),clientAlerts:f.clientAlerts==='on'};
 }else if(k==='resolution'){check(c.term&&!c.term.resolved&&['Renewed','Closed'].includes(f.status),'Select an open term.');c.term.resolved=f.status}
 else if(k==='feedback'){check(c.term&&[1,2,3,4,5].includes(Number(f.score)),'Select a rating.');c.term.feedback={score:Number(f.score),comment:String(f.comment||'').slice(0,1500),by:p.id,date:today}}
 else{check(web(c),'Choose a website project.');const w=c.webIntake??={};
  if(k==='webIntake'){check(!w.started,'Website work already started.');
   const days=Number(f.days);check([7,14].includes(days),'Choose a delivery window.');
   Object.assign(w,{business:String(f.business||'').trim().slice(0,180),access:f.access==='on',content:f.content==='on',logo:f.logo==='on',days});
   if(w.logoTask&&!s.tasks.some(t=>t.id===w.logoTask&&t.status==='Done'))w.logo=false;
  }else if(k==='logoTask'){check(!w.started&&!w.logoTask&&c.status==='Awaiting operations','Clear the advance and add the logo task before website dispatch.');
   const q=s.documents?.find(d=>d.id===c.quote&&d.status==='Accepted'),idx=Number(f.line),item=q?.items[idx];
   check(item&&item.rate>0,'Choose the separately priced logo line from the accepted quotation.');
   const e=s.people.find(e=>e.branch===b&&e.id===f.owner&&['Designer','Employee'].includes(e.role));check(e,'Choose a branch designer or employee.');const due=asDate(f.due);
   w.logoTask=crypto.randomUUID();w.logo=false;w.logoCharge=item.qty*item.rate;
   s.tasks.unshift({id:w.logoTask,branch:b,client:c.id,project:c.name,person:e.id,role:e.role,title:'Create client logo',brief:item.description,status:'To do',date:new Date().toISOString(),due:due.toISOString()});
   s.notes.unshift({id:crypto.randomUUID(),person:e.id,text:c.name+' · Create client logo',date:new Date().toISOString(),read:false});
  }else{check(w.started&&!w.launched,'Start the website before recording launch.');const url=new URL(f.url);check(url.protocol==='https:','Enter the live HTTPS address.');w.launched={url:url.href,date:today,by:p.id}}
 }return true;
}
export function startWebsite(s,c){
 const w=c.webIntake;check(w?.business&&w.access&&w.content&&(w.logo||s.tasks.some(t=>t.id===w.logoTask&&t.status==='Done')),'Complete website intake in Content & delivery: business name, logo, content and access.');
 w.started=localDay(c.branch);w.target=plusDays(w.started,w.days);return w.target;
}
