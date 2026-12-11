import {serviceName} from './services.mjs';
import {branches,roles} from './operations.mjs';
export const templates=[...roles.filter(r=>r!=='Super Admin'),'Sales Manager','Sales Executive'];
export const departments=['Sales','Design','Projects','Inventory & Purchasing','Finance','Human Resources','Marketing','Operations'];
const defaultDept={'HR Manager':'Human Resources','Social Media Manager':'Marketing','Video Editor':'Marketing','Operations Manager':'Operations','Admin':'Operations','Finance Manager':'Finance','Website Developer':'Projects','SEO Specialist':'Marketing','Project Manager':'Projects',Designer:'Design',Inventory:'Inventory & Purchasing',Finance:'Finance',HR:'Human Resources',Marketing:'Marketing',Employee:'Operations','Sales Executive':'Sales','Sales Manager':'Sales'};
function clean(v,label){if(typeof v!=='string'||!v.trim()||v.trim().length>160)throw Error('Enter a valid '+label+'.');return v.trim()}
const fail=m=>{throw Error(m)};
export function profile(f){const branch=branches.includes(f.branch)?f.branch:fail('Choose a primary studio.');return {name:clean(f.name,'company name'),address:clean(f.address,'office address'),email:clean(f.email,'company email').toLowerCase(),branch,admin:clean(f.admin,'administrator name')}}
export function register(user,f){if(clean(f.adminEmail,'administrator email').toLowerCase()!==user.email.toLowerCase())fail('Sign in with the Super Admin email used in registration.');const company=profile(f);if(!/^[^ @]+@[^ @]+\.[^ @]+$/.test(company.email))fail('Enter a valid company email.');let s={company,departments:[],jobRoles:[],opportunities:[],people:[],clients:[],tasks:[],notes:[],stock:[],orders:[],journal:[],bills:[],attendance:[],pay:[],campaigns:[],activity:[],requests:[]};s.people.push({id:'owner',identity:user.userId,email:user.email.toLowerCase(),name:company.admin,role:'Super Admin',branch:company.branch,salary:0});return s}
export function upgrade(s){if(s.departments)return;s.legacy=true;s.departments=departments.map(name=>({id:name,name}));s.jobRoles=templates.map(base=>({id:base,name:base,base,dept:defaultDept[base]}));s.opportunities=[];for(const p of s.people)if(p.role!=='Super Admin'){p.job=p.role;p.dept=defaultDept[p.role]}}
export function setup(s,p,k,f,branch){
 const superuser=p.role==='Super Admin';
 if(['company','department','job','jobLogin','starter'].includes(k)&&!superuser)fail('Company administrator access required.');
 if(k==='company'){const q=profile(f);if(!/^[^ @]+@[^ @]+\.[^ @]+$/.test(q.email))fail('Enter a valid company email.');const details={};
 for(const [key,limit] of Object.entries({legalName:160,industry:160,phone:40,website:250,about:1000,registrationNumber:80})){
  if(!(key in f))continue;
  if(typeof f[key]!=='string'||f[key].trim().length>limit)fail('Check the length of the company details.');
  details[key]=f[key].trim();
 }
 if(details.website&&!/^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(details.website))fail('Enter a website starting with https:// or http://.');
 if('image' in f){
  if(typeof f.image!=='string'||f.image.length>30000||(f.image&&!/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(f.image)))fail('Choose a smaller PNG, JPEG or WebP image.');
  details.image=f.image;
 }
 s.company={...s.company,...q,...details};p.name=q.admin;return true}
 if(k==='department'){const name=clean(f.name,'department name');if(s.departments.some(d=>d.name.toLowerCase()===name.toLowerCase()))fail('Department already exists.');s.departments.push({id:crypto.randomUUID(),name});return true}
 if(k==='jobLogin'){const job=s.jobRoles.find(r=>r.id===f.id);if(!job)fail('Choose a configured role.');job.managerSignIn=f.mode==='manager';return true}
 if(k==='job'){const dept=s.departments.find(d=>d.id===f.dept);if(!dept||!templates.includes(f.base))fail('Choose a department and access profile.');const name=clean(f.name,'role name');if(s.jobRoles.some(r=>r.dept===dept.id&&r.name.toLowerCase()===name.toLowerCase()))fail('Role already exists in this department.');s.jobRoles.push({id:crypto.randomUUID(),name,base:f.base,dept:dept.id,managerSignIn:f.mode==='manager'});return true}
 if(k==='starter'){for(const name of departments){if(!s.departments.some(d=>d.name.toLowerCase()===name.toLowerCase()))setup(s,p,'department',{name},branch)}
 for(const base of templates){const dept=s.departments.find(d=>d.name.toLowerCase()===defaultDept[base].toLowerCase());if(!s.jobRoles.some(r=>r.dept===dept.id&&r.base===base))setup(s,p,'job',{name:base,base,dept:dept.id},branch)}return true}
 if(k==='person'){if(!superuser&&!['HR','HR Manager'].includes(p.role))fail('HR access required.');const job=s.jobRoles.find(r=>r.id===f.job);if(!job)fail('Choose a configured department role.');if(!superuser&&job.base!=='Employee')fail('Only the Super Admin can grant departmental access.');const email=clean(f.email,'employee email').toLowerCase();if(!/^[^ @]+@[^ @]+\.[^ @]+$/.test(email)||s.people.some(e=>e.email===email))fail('Enter a unique employee email.');const salary=Number(f.salary);if(!Number.isFinite(salary)||salary<0||salary>1e9)fail('Enter a valid monthly salary.');s.people.push({id:crypto.randomUUID(),branch,name:clean(f.name,'employee name'),email,role:job.base,dept:job.dept,job:job.id,salary:Math.round(salary*100)/100});return true}
 return false
}
export const stages=['Enquiry','Qualified','Survey','Proposal','Negotiation','Won','Lost'];
export const salesRoles=['Sales Executive','Sales Manager'];
export function pipeline(s,p,k,f,branch,activate){
 if(!['lead','stage'].includes(k))return false;
 if(p.role!=='Super Admin'&&!salesRoles.includes(p.role))fail('Sales access required.');
 if(k==='lead'){const owner=p.role==='Sales Executive'?p:s.people.find(e=>e.id===f.owner&&e.branch===branch&&salesRoles.includes(e.role));if(!owner)fail('Add a sales employee in this branch first.');const value=Number(f.value);if(!Number.isFinite(value)||value<0||value>1e9)fail('Enter a valid opportunity amount.');const next=clean(f.next,'follow-up date');if(!/^\d{4}-\d{2}-\d{2}$/.test(next))fail('Enter a valid follow-up date.');const l={id:crypto.randomUUID(),branch,name:clean(f.name,'project name'),contact:clean(f.contact,'customer contact'),scope:serviceName(f.scope),value,owner:owner.id,next,status:'Enquiry',history:[]};s.opportunities.unshift(l);s.notes.unshift({id:crypto.randomUUID(),person:owner.id,text:'Sales follow-up · '+l.name,date:new Date().toISOString(),read:false});return true}
 const l=s.opportunities.find(x=>x.id===f.id&&x.branch===branch&&(p.role!=='Sales Executive'||x.owner===p.id));if(!l)fail('Opportunity unavailable.');if(!stages.includes(f.status))fail('Choose a stage.');if(l.status==='Won'){if(f.status==='Won')return true;fail('This opportunity has already created a project.')}
 if(f.status==='Won'){let c={id:crypto.randomUUID(),branch,name:l.name,value:l.value,scope:l.scope,status:'Proposal',source:'Sales',contact:l.contact,opportunity:l.id,campaign:'',date:new Date().toISOString()};for(const d of s.documents||[])if(d.client===l.id)d.client=c.id;activate(s,c);s.clients.unshift(c);l.client=c.id}
 if(f.next){if(!/^\d{4}-\d{2}-\d{2}$/.test(f.next))fail('Enter a valid follow-up date.');l.next=f.next}
 if(f.status==='Lost')l.reason=clean(f.reason,'lost reason');
 l.history.unshift({from:l.status,to:f.status,by:p.name,date:new Date().toISOString()});l.status=f.status;return true
}
