import {onLeave} from './project-tools.mjs';
import {supportedServices,agencyServices,deliveryServices,dispatchers} from './services.mjs';
const socialScopes=['Social media management','Video production','Full-service marketing'];
export const digital=scope=>typeof scope==='string' && scope.trim().length>0 && (!supportedServices.includes(scope)||[...agencyServices,...deliveryServices,...socialScopes].includes(scope));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const offset=b=>b==='Dubai'?'+04:00':'+05:30';
function note(s,person,text){s.notes.unshift({id:uid(),person,text,date:now(),read:false})}
function dateAfter(day,n){const dt=new Date(day+'T12:00:00Z');dt.setUTCDate(dt.getUTCDate()+n);return dt.toISOString().slice(0,10)}
function planCalendar(s,c,q){
 if(!socialScopes.includes(c.scope))return;
 s.calendar??=[];
 if(s.calendar.some(item=>item.client===c.id&&(item.quote===q.id||!item.quote)))return;
 const count=q.posts+q.reels;
 for(let week=0;week<q.weeks;week++)for(let slot=0;slot<count;slot++){
  const kind=Math.floor((slot+1)*q.reels/count)>Math.floor(slot*q.reels/count)?'Reel':'Post';
  const publish=dateAfter(q.start,7*week+Math.floor(slot*7/count));
  s.calendar.push({id:uid(),quote:q.id,client:c.id,branch:c.branch,project:c.name,kind,title:kind+' · Week '+(week+1)+' / '+(slot+1),platforms:q.platforms,publish,time:'17:00',draft:dateAfter(publish,-2),approval:dateAfter(publish,-1),status:'Staff needed',owner:'',tag:'FW'+uid().replaceAll('-','').slice(0,12)});
 }
}
export function releaseDelivery(s,c){
 if(!c||!digital(c.scope))return;
 c.gated=true;
 const q=s.documents?.find(d=>d.client===c.id&&d.type==='Quotation'&&d.status==='Accepted');
 if(q)planCalendar(s,c,q);
 if(['Active','Awaiting operations'].includes(c.status))return;
 if(!q){c.status='Awaiting quotation';return}
 c.quote=q.id;
 if((c.received||0)<q.advance){c.status='Awaiting advance';return}
 c.status='Awaiting operations';c.value=q.total;
 const recipients=s.people.filter(e=>dispatchers.includes(e.role)&&(e.branch===c.branch||e.role==='Super Admin'));
 for(const p of recipients)note(s,p.id,c.name+' · Ready for operations');

}
function packageSummary(s,c){
 if(!socialScopes.includes(c.scope))return null;
 const q=s.documents?.find(doc=>doc.client===c.id&&doc.type==='Quotation'&&doc.status==='Accepted');
 return q?{number:q.number,posts:q.posts*q.weeks,reels:q.reels*q.weeks,weeks:q.weeks,start:q.start}:null;
}
export function deliveryView(s,p,b,d){
 const ops=dispatchers.includes(p.role),items=(s.calendar||[]).filter(i=>i.branch===b&&(ops||i.owner===p.id));
 if(!ops&&!items.length)return;
 d.access.push('delivery');d.calendar=items;
 d.deliveryClients=s.clients.filter(c=>c.branch===b&&(ops||items.some(i=>i.client===c.id))).map(c=>({id:c.id,name:c.name,scope:c.scope,status:c.status,...(ops?{package:packageSummary(s,c),extraDeadline:c.extraDeadline,term:c.term,termHistory:c.termHistory||[],intake:c.webIntake||{},logoItems:(s.documents?.find(q=>q.id===c.quote)?.items||[]).map((i,n)=>({n,name:i.description,amount:i.qty*i.rate})),settings:c.socialSettings||{},report:c.lastReport,tracked:c.tracked||[],sync:c.sync,sendState:c.sendState}: {})}));
}
export function delivery(s,p,k,f,b){
 if(!['calendarAssign','calendarMove','socialSettings','packageDispatch','socialReport'].includes(k))return false;
 const ops=dispatchers.includes(p.role),c=s.clients.find(x=>x.id===f.client&&x.branch===b);check(c,'Client unavailable.');
 const items=(s.calendar||[]).filter(i=>i.client===c.id);
 if(k==='socialSettings'){check(ops,'Manager required.');c.socialSettings={consent:f.consent==='on',updates:f.updates==='on',reports:f.reports==='on'};check(c.socialSettings.consent||!(c.socialSettings.reports||c.socialSettings.updates),'Record client consent.');return true}
 if(k==='socialReport'){check(ops,'Manager required.');c.lastReport=makeReport(s,c);return true}
 if(k==='packageDispatch'||k==='calendarAssign'){
  check(ops,'Operations access required.');check(!['Awaiting quotation','Awaiting advance'].includes(c.status),'Finance must record the agreed advance before assignment.');let e=s.people.find(e=>e.id===f.owner&&e.branch===b);
  if(k==='calendarAssign'&&f.owner==='auto'){
   const kind=f.id?items.find(i=>i.id===f.id)?.kind:f.kind;
   const role=kind==='Reel'?'Video Editor':'Designer';
   const load=id=>s.tasks.filter(t=>t.person===id&&t.status!=='Done').length;
   e=s.people.filter(p=>p.branch===b&&p.role===role).sort((a,b)=>load(a.id)-load(b.id)||a.id.localeCompare(b.id))[0];
   check(e||f.backup,'Add a '+role+' in this branch or choose another employee manually.');
  }
  check(e||(k==='calendarAssign'&&f.owner==='auto'&&f.backup),'Add or select a branch employee.');
  if(k==='packageDispatch'){check(c.status==='Awaiting operations'&&!items.length&&!deliveryServices.includes(c.scope),'Use the designated project queue.');check(f.title?.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(f.due),'Enter the deliverable and deadline.');
   s.tasks.unshift({id:uid(),client:c.id,branch:b,project:c.name,person:e.id,role:e.role,title:f.title.slice(0,200),due:new Date(f.due+'T17:00:00'+offset(b)).toISOString(),status:'To do',date:now()});note(s,e.id,c.name+' · '+f.title);
  }else{
   const selected=items.filter(i=>f.id?i.id===f.id:(!i.owner&&i.kind===f.kind));check(selected.length,'No matching work.');
   for(const i of selected){
    const workDay=f.publish?dateAfter(f.publish,-2):i.draft;
    if(f.owner==='auto'){
     const role=i.kind==='Reel'?'Video Editor':'Designer';
     const load=id=>s.tasks.filter(t=>t.person===id&&t.status!=='Done').length;
     e=s.people.filter(x=>x.branch===b&&x.role===role&&!onLeave(s,x.id,workDay)).sort((a,b)=>load(a.id)-load(b.id)||a.id.localeCompare(b.id))[0];
    }else e=s.people.find(x=>x.id===f.owner&&x.branch===b);
    const backup=s.people.find(x=>x.id===f.backup&&x.branch===b&&x.role!=='Super Admin');
    if(f.backup)check(backup&&backup.id!==f.owner,'Choose a different backup employee.');
    if(!e||onLeave(s,e.id,workDay))e=backup&&!onLeave(s,backup.id,workDay)?backup:null;
    check(e,'No available assignee on the draft date. Choose a backup or reschedule.');
    if('backup' in f)i.backup=f.backup||'';
    check(i.status!=='Published','This item is published.');if(i.owner&&i.owner!==e.id)note(s,i.owner,'Transferred · '+i.title);i.owner=e.id;if(i.status==='Staff needed')i.status='Planned';
    const previousAsset=i.asset||'';
    if(f.id&&'channel' in f){check(['','Instagram','Facebook'].includes(f.channel),'Unknown publishing channel.');check(!(f.channel==='Facebook'&&i.kind==='Reel'),'Facebook reels can be posted in Meta and tracked here.');if(f.channel){check(f.asset&&new URL(f.asset).protocol==='https:','Add an HTTPS media URL for automatic publishing.');check(!['Scheduled','Approved'].includes(i.status),'Update the media before approval.')}i.channel=f.channel;i.asset=String(f.asset||'').slice(0,2000)}
    if(i.status==='Awaiting approval'&&(f.title&&f.title!==i.title||f.brief&&f.brief!==i.brief||'asset' in f&&f.asset!==previousAsset)){
     for(const r of s.projectReviews||[])if(r.item===i.id&&r.status==='Pending')r.status='Replaced';
    }
    if(f.title)i.title=f.title.slice(0,200);if(f.brief)i.brief=f.brief.slice(0,1500);
    if(f.publish){check(/^\d{4}-\d{2}-\d{2}$/.test(f.publish)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time),'Select publication date and time.');i.publish=f.publish;i.time=f.time;i.draft=dateAfter(i.publish,-2);i.approval=dateAfter(i.publish,-1)}
    let t=s.tasks.find(t=>t.calendar===i.id);if(!t){t={id:uid(),calendar:i.id,client:c.id,branch:b,project:c.name,status:'To do',date:now()};s.tasks.unshift(t)}
    Object.assign(t,{person:e.id,role:e.role,title:i.title,brief:i.brief||i.platforms,due:new Date(i.draft+'T17:00:00'+offset(b)).toISOString()});note(s,e.id,c.name+' · '+i.title);
   }
  }c.status='Active';return true;
 }
 const i=items.find(x=>x.id===f.id);check(i&&(ops||i.owner===p.id),'Assignment unavailable.');
 const flow=['Planned','In production','Awaiting approval','Approved','Scheduled','Published'];const target=flow[flow.indexOf(i.status)+1];check(i.status!=='Staff needed'&&target&&target===f.status,'Refresh the calendar before updating.');if(target==='Approved'&&(s.projectReviews||[]).some(r=>r.item===i.id&&r.status==='Pending'))throw Error('Wait for the client decision or cancel the open review.');if(target==='Approved')check(ops,'Operations records client approval.');
 if(target==='Published'){const u=new URL(f.link);check(u.protocol==='https:'&&/^(www\.)?(instagram|facebook)\.com$/.test(u.hostname),'Enter the published Instagram or Facebook URL.');i.link=u.href;i.publishedAt=now();i.verified=false}
 i.status=target;const t=s.tasks.find(t=>t.calendar===i.id);if(t)t.status=target==='Published'?'Done':'In progress';return true;
}
export function makeReport(s,c,end=Date.now()){const q=s.documents?.find(q=>q.id===c.quote);const days=Number(q?.reportDays)||7;const entries=(s.calendar||[]).filter(i=>i.client===c.id);const posted=entries.filter(i=>Date.parse(i.publishedAt)>=end-days*86400000&&Date.parse(i.publishedAt)<end);
 return {date:new Date(end).toISOString(),days,text:c.name+' · '+days+'-day report: '+posted.length+' published, '+entries.filter(i=>i.status==='Awaiting approval').length+' awaiting approval.'+posted.map(i=>'\n'+i.title+' '+i.link).join('')};
}
