import {accrueReferral} from './partners.mjs';
import {web,startWebsite} from './client-care.mjs';
import {digital,releaseDelivery} from './delivery.mjs';
import {record} from './automations.mjs';
import {agencyServices,serviceName,deliverables,projectManagers,dispatchers} from './services.mjs';
export const roles=['Super Admin','Project Manager','Designer','Inventory','Finance','HR','Marketing','Employee','Operations Manager','Website Developer','SEO Specialist','Admin','Finance Manager','Video Editor','Social Media Manager','HR Manager'];
export const branches=['Dubai','Kerala'];
export const modules={clients:['Project Manager','Marketing','Admin','Operations Manager'],stock:['Inventory'],finance:['Finance','Finance Manager'],people:['HR','HR Manager'],campaigns:['Marketing','Social Media Manager'],reports:['Admin','Operations Manager','Finance Manager','Project Manager','Finance','Marketing','Inventory','HR','HR Manager']};
const need=(v,msg)=>{if(!v)throw Error(msg)};
const val=v=>{let n=Number(v);need(Number.isFinite(n)&&n>=0&&n<=1e9,'Enter a valid positive amount.');return Math.round(n*100)/100};
const str=v=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=200,'Enter a value (up to 200 characters).');return v.trim()};
const choose=(v,options)=>{need(options.includes(v),'Choose a listed option.');return v};
const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const day=(branch,date=new Date())=>date.toLocaleDateString('en-CA',{timeZone:branch==='Kerala'?'Asia/Kolkata':'Asia/Dubai'});
const month=branch=>day(branch).slice(0,7);
const allowed=(p,m)=>p.role==='Super Admin'||modules[m]?.includes(p.role);
const inside=(p,r)=>p.role==='Super Admin'||r.branch===p.branch;
function notify(s,person,text){s.notes.unshift({id:uid(),person,text,date:now(),read:false})}
export function activate(s,c){
 if(c.status==='Active'||c.status==='Awaiting operations')return;
 if(digital(c.scope)){releaseDelivery(s,c);return}
 if(deliverables(c.scope).length){
  c.status='Awaiting operations';
  const managers=s.people.filter(e=>e.branch===c.branch&&['Operations Manager','Admin'].includes(e.role));
  const recipients=managers.length?managers:s.people.filter(e=>e.role==='Super Admin');
  for(const manager of recipients)notify(s,manager.id,c.name+' · Review scope and assign delivery');
  record(s,'handoff',c.branch,c.name+' · Sent to operations');
  return;
 }
 const plan=agencyServices.includes(c.scope)?[['Project Manager','Confirm the client brief'],['Designer','Prepare campaign creative'],['Marketing','Plan channels and launch dates']]:[['Project Manager','Schedule the site survey'],['Designer',c.scope==='Wall finishing'?'Prepare finish samples':'Prepare room selections'],['Inventory','Check material availability']];
 const assignments=plan.map(([role,title])=>{let candidates=s.people.filter(p=>p.role===role&&p.branch===c.branch);need(candidates.length,'Assign a '+role+' to this branch first.');const load=p=>s.tasks.filter(t=>t.person===p.id&&t.status!=='Done').length;candidates.sort((a,b)=>load(a)-load(b)||a.id.localeCompare(b.id));const person=candidates.find(e=>e.id===c.owners?.[role])||candidates[0];return {person:person.id,role,title}});
 c.owners=Object.fromEntries(assignments.map(a=>[a.role,a.person]));c.status='Active';record(s,'handoff',c.branch,c.name+' · '+assignments.length+' tasks assigned');for(const a of assignments){s.tasks.unshift({...a,id:uid(),client:c.id,branch:c.branch,project:c.name,status:'To do',date:now()});notify(s,a.person,c.name+' · '+a.title)}
}
export function identify(s,user){return s.people.find(p=>p.identity===user.userId)||s.people.find(p=>!p.identity&&p.email&&p.email===user.email.toLowerCase())}
export function view(s,p,b){
 const region=p.role==='Super Admin'?choose(b||p.branch,branches):p.branch;
 const local=rows=>rows.filter(r=>r.branch===region);
 const own=rows=>rows.filter(r=>r.person===p.id);
 const data={person:{id:p.id,name:p.name,role:p.role,branch:p.branch,salary:p.salary},region,access:Object.keys(modules).filter(m=>allowed(p,m)),tasks:projectManagers.includes(p.role)?local(s.tasks):own(s.tasks),notes:own(s.notes),myAttendance:own(s.attendance),myPay:own(s.pay)};
 for(const [m,keys] of Object.entries({clients:['clients'],stock:['stock','orders'],finance:['journal','bills'],people:['people','attendance','pay'],campaigns:['campaigns']}))if(allowed(p,m))for(const k of keys)data[k]=local(s[k]).map(({identity,...r})=>r);
 if(allowed(p,'clients')||allowed(p,'people'))data.team=local(s.people).map(({id,name,role})=>({id,name,role}));
 if(allowed(p,'finance'))data.payables=local(s.orders);
 if(allowed(p,'campaigns'))data.leads=local(s.clients).map(({campaign,status,value})=>({campaign,status,value}));
 return data
}
export function act(s,p,k,f,b){
 const branch=p.role==='Super Admin'?choose(b,branches):p.branch;
 const guard=m=>need(allowed(p,m),'This action requires a different workspace role.');
 const find=(list,id)=>{const r=s[list].find(x=>x.id===id&&inside(p,x)&&x.branch===branch);need(r,'Record unavailable.');return r};
 const post=(desc,debit,credit,amount)=>s.journal.unshift({id:uid(),branch,date:now(),desc,debit,credit,amount});
 const amount=()=>{let n=val(f.amount);need(n>0,'Amount must exceed zero.');return n};
 const units=()=>{let n=Number(f.qty);need(Number.isInteger(n)&&n>0&&n<=1e7,'Enter a positive whole quantity.');return n};
 switch(k){
 case 'dispatch':{
  need(dispatchers.includes(p.role),'Operations access required.');
  const c=find('clients',f.id);
  need(c.status==='Awaiting operations','This project is no longer waiting for dispatch.');
  const streams=deliverables(c.scope);
  need(streams.length,'Select a delivery service.');
  const due=web(c)?startWebsite(s,c):str(f.due);
  need(/^\d{4}-\d{2}-\d{2}$/.test(due)&&Number.isFinite(Date.parse(due)),'Choose a valid deadline.');
  const brief={};
  if(streams.includes('website')){
   const pages=String(f.pages||'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
   need(pages.length>0&&pages.length<=100&&pages.every(x=>x.length<=100),'Enter the page names, separated by commas.');
   brief.pages=pages;
  }
  if(streams.includes('seo'))brief.seo=str(f.seoBrief);
  const assignments=streams.map(stream=>{
   const role=stream==='website'?'Website Developer':'SEO Specialist';
   const employee=s.people.find(e=>e.id===f[stream]&&e.branch===branch&&[role,'Employee'].includes(e.role));
   need(employee,'Select a branch employee for '+role+'.');
   return {stream,role:employee.role,person:employee.id,title:stream==='website'?'Build website · '+brief.pages.length+' pages':'Deliver SEO work',brief:stream==='website'?brief.pages.join(', '):brief.seo};
  });
  c.brief=brief;c.status='Active';c.dispatchedBy=p.id;
  for(const assignment of assignments){
   const task={...assignment,id:uid(),client:c.id,branch,project:c.name,status:'To do',date:now(),due:new Date(due+'T17:00:00'+(branch==='Dubai'?'+04:00':'+05:30')).toISOString()};
   s.tasks.unshift(task);notify(s,task.person,c.name+' · '+task.title+' · due '+due);
  }
  record(s,'handoff',branch,c.name+' · Operations assigned '+assignments.length+' workstream(s)');
 }break;
 case 'reassign':{
  need(dispatchers.includes(p.role),'Operations access required.');
  const task=find('tasks',f.id);need(!task.calendar,'Reassign this task in Content calendar.');
  need(task.status!=='Done','Reopen completed work before reassigning it.');
  const eligible=task.stream==='website'?['Website Developer','Employee']:task.stream==='seo'?['SEO Specialist','Employee']:[task.role];
  const target=s.people.find(e=>e.id===f.person&&eligible.includes(e.role)&&e.branch===branch);
  need(target,'Select an eligible employee from this branch.');
  if(target.id===task.person)break;
  notify(s,task.person,task.project+' · Assignment transferred: '+task.title);
  task.person=target.id;task.role=target.role;
  notify(s,target.id,task.project+' · Assigned: '+task.title);
 }break;
 case 'planTask':{need(projectManagers.includes(p.role),'Project manager required.');const c=find('clients',f.client);need((!c.gated||c.status==='Active')&&c.status!=='Awaiting operations','Dispatch the project brief first.');const role=choose(f.role,[...roles.slice(1),'Sales Executive','Sales Manager']);const member=s.people.find(e=>e.id===(f.person||c.owners?.[role])&&e.role===role&&e.branch===branch);need(member,'Select a matching employee for this project role.');const due=String(f.due);need(/^\d{4}-\d{2}-\d{2}$/.test(due)&&Number.isFinite(Date.parse(due)),'Select a valid deadline.');c.owners??={};c.owners[role]=member.id;const task={id:uid(),role,person:member.id,title:str(f.name),client:c.id,branch,project:c.name,status:'To do',date:now(),due:new Date(due+'T17:00:00'+(branch==='Dubai'?'+04:00':'+05:30')).toISOString()};s.tasks.unshift(task);notify(s,member.id,c.name+' · '+task.title+' · due '+due)}break;
 case 'deadline':{need(projectManagers.includes(p.role),'Project manager required.');const r=find('tasks',f.id);need(/^\d{4}-\d{2}-\d{2}$/.test(f.due),'Enter a deadline.');r.due=new Date(f.due+'T17:00:00'+(branch==='Dubai'?'+04:00':'+05:30')).toISOString();notify(s,r.person,'Deadline updated · '+r.title+' · '+f.due)}break;
 case 'client':guard('clients');{const campaign=f.campaign?find('campaigns',f.campaign).id:'';const c={id:uid(),branch,name:str(f.name),value:val(f.value),scope:serviceName(f.scope),status:'Proposal',source:'Direct',campaign,date:now()};s.clients.unshift(c);if(f.status==='Active'||digital(c.scope))activate(s,c)}break;
 case 'activate':guard('clients');activate(s,find('clients',f.id));break;
 case 'task':{const r=find('tasks',f.id);need(!r.calendar,'Update this item in Content calendar.');need(projectManagers.includes(p.role)||p.id===r.person,'Task belongs to another employee.');r.status=choose(f.status,['To do','In progress','Done'])}break;
 case 'note':{const n=s.notes.find(n=>n.id===f.id&&n.person===p.id);need(n,'Notification unavailable.');n.read=true}break;
 case 'item':guard('stock');s.stock.unshift({id:uid(),branch,name:str(f.name),unit:str(f.unit),qty:0,min:val(f.min)});break;
 case 'order':guard('stock');{const item=find('stock',f.item);s.orders.unshift({id:uid(),branch,item:item.id,name:item.name,vendor:str(f.vendor),qty:units(),amount:amount(),status:'Ordered',date:now()})}break;
 case 'receive':guard('stock');{const o=find('orders',f.id);if(o.status!=='Ordered')break;find('stock',o.item).qty+=o.qty;o.status='Received';record(s,'receipt',branch,o.name+' · '+o.qty+' received');post(o.vendor+' · '+o.name,'Inventory','Payables',o.amount)}break;
 case 'issue':guard('stock');{const i=find('stock',f.id),qty=units();need(i.qty>=qty,'Insufficient stock.');const crossed=i.qty>i.min&&i.qty-qty<=i.min;i.qty-=qty;if(crossed){const recipients=s.people.filter(e=>e.branch===branch&&e.role==='Inventory');if(!recipients.length)recipients.push(s.people.find(e=>e.role==='Super Admin'));for(const e of recipients)notify(s,e.id,'Reorder alert · '+i.name+' · '+i.qty+' '+i.unit+' remaining');record(s,'stock',branch,i.name+' · '+i.qty+' remaining')}s.activity.push({branch,kind:'Issue',item:i.name,qty,reference:str(f.reference),date:now()})}break;
 case 'invoice':guard('finance');{let name=str(f.name),n=amount();s.bills.unshift({id:uid(),branch,name,amount:n,paid:0,date:now()});post(name,'Receivables','Revenue',n)}break;
 case 'collect':guard('finance');{let bill=find('bills',f.id),n=amount();need(n<=Math.round((bill.amount-bill.paid)*100)/100,'Receipt exceeds the balance.');bill.paid=val(bill.paid+n);accrueReferral(s,s.documents?.find(doc=>doc.id===bill.id)?.client,n);post(bill.name,'Cash','Receivables',n)}break;
 case 'expense':guard('finance');post(str(f.name),'Expense','Cash',amount());break;
 case 'settle':guard('finance');{const o=find('orders',f.id);need(o.status==='Received','Receive this order before settlement.');o.status='Paid';post(o.vendor,'Payables','Cash',o.amount)}break;
 case 'person':guard('people');{const email=str(f.email).toLowerCase();need(/^[^ @]+@[^ @]+\.[^ @]+$/.test(email)&&!s.people.some(x=>x.email===email),'Enter a unique employee email.');let role=p.role==='Super Admin'?choose(f.role,roles.slice(1)):'Employee';s.people.push({id:uid(),branch,email,name:str(f.name),role,salary:val(f.salary)})}break;
 case 'link':need(p.role==='Super Admin','Super Admin required.');{const e=find('people',f.id),email=str(f.email).toLowerCase();need(!e.email&&/^[^ @]+@[^ @]+\.[^ @]+$/.test(email)&&!s.people.some(r=>r.email===email),'Choose an unlinked profile and unique email.');e.email=email}break;
 case 'clock':{const date=day(p.branch),open=s.attendance.find(r=>r.person===p.id&&!r.out);if(open){open.out=now()}else{need(!s.attendance.some(a=>a.person===p.id&&a.date===date),'Attendance already completed today.');s.attendance.unshift({id:uid(),branch:p.branch,name:p.name,person:p.id,date,in:now(),out:null})}}break;
 case 'payroll':guard('people');{const period=str(f.period);need(/^\d{4}-(0[1-9]|1[0-2])$/.test(period)&&period<=month(branch),'Choose a current or past payroll month.');const staff=s.people.filter(e=>e.branch===branch&&e.salary>0&&!s.pay.some(r=>r.period===period&&r.person===e.id));need(staff.length,'Payroll already generated or no salaried staff.');for(const e of staff){s.pay.unshift({id:uid(),branch,name:e.name,person:e.id,period,amount:e.salary,date:now()});notify(s,e.id,'Your payslip is ready for '+period)}record(s,'payroll',branch,period+' · '+staff.length+' payslips created');post('Payroll '+period,'Salary expense','Payroll payable',staff.reduce((n,e)=>n+e.salary,0))}break;
 case 'campaign':guard('campaigns');s.campaigns.unshift({id:uid(),branch,name:str(f.name),channel:choose(f.channel,['Instagram','Referral','Website','Events','WhatsApp']),budget:val(f.budget),status:'Running'});break;
 case 'campaignState':guard('campaigns');find('campaigns',f.id).status=choose(f.status,['Running','Paused','Closed']);break;
 default:throw Error('Unknown operation.')
 }
}
