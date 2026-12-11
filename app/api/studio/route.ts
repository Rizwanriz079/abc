import {projectView,projectTools,creatorEvidence} from '../../../lib/project-tools.mjs';
import {partnerAction,partnerData,portal} from '../../../lib/partners.mjs';
import {managerHome,managerSignIn} from '../../../lib/services.mjs';
import {issueEmployeeIds} from '../../../lib/employee-id.mjs';
import {dueCare,careAction} from '../../../lib/client-care.mjs';
import {research,canResearch} from '../../../lib/research.mjs';
import {commercial,commercialView} from '../../../lib/documents.mjs';
import {delivery,deliveryView} from '../../../lib/delivery.mjs';
import {dueFollowups,visibleRules} from '../../../lib/automations.mjs';
import {session,credential,staffCode} from '../../../lib/staff-auth.mjs';
import {available,interpret,report} from '../../../lib/assistant.mjs';
import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {identify,act,view,activate,branches} from '../../../lib/operations.mjs';
import {upgrade,register,setup,pipeline,salesRoles,templates} from '../../../lib/company.mjs';
export const dynamic='force-dynamic';
const reply=(obj:any,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'private, no-store'}});
const members="SELECT 1 FROM json_each(workspace.data,'$.people') AS m WHERE json_extract(m.value,'$.identity')=? OR lower(json_extract(m.value,'$.email'))=?";
const elsewhere="SELECT 1 FROM workspace AS w,json_each(w.data,'$.people') AS m WHERE w.id<>? AND lower(json_extract(m.value,'$.email'))=?";
async function run(req:Request,write:boolean){
 const user=await getChatGPTUser();
 const url=new URL(req.url);if(write&&new URL(req.headers.get('origin')||url.origin).origin!==url.origin)return reply({error:'Invalid origin.'},403);
 const db=env.DB;if(!db)return reply({error:'Database unavailable.'},503);
 try{const registering=url.searchParams.get('entry')==='register';const staff=registering?null:await session(req,db);if(!staff&&!user)return reply({signin:true});const input=write?await req.json():{},email=user?.email.toLowerCase()||'',fields=input.fields||{};
 if(registering&&write&&!['register','enableLogin'].includes(input.action))return reply({error:'Invalid registration action.'},400);
 for(let round=0;round<5;round++){
 const row=staff?await db.prepare('SELECT id,version,data FROM workspace WHERE id=?').bind(staff.company).first<{id:number,version:number,data:string}>():await db.prepare('SELECT id,version,data FROM workspace WHERE EXISTS ('+members+') LIMIT 1').bind(user?.userId||'',email).first<{id:number,version:number,data:string}>();
 if(!row){if(!user||staff)return reply({error:'Please sign in again.'},401);if(!write)return reply({registration:true,email,name:user.fullName||''});if(input.action!=='register')return reply({error:'Register a company first.'},403);
 const state:any=register(user,fields);state.passwords={owner:await credential(fields.password)};const inserted=await db.prepare('INSERT INTO workspace(version,data) SELECT 1,? WHERE NOT EXISTS (SELECT 1 FROM workspace WHERE EXISTS ('+members+'))').bind(JSON.stringify(state),user.userId,email).run();if(!inserted.meta.changes)return reply({error:'This account already belongs to a company. Use the login page.'},409);return reply({registered:true})}
 const s=JSON.parse(row.data);upgrade(s);
 if(staff?.person.startsWith('PT-')){
  const partner=s.partners?.find((x:any)=>x.id===staff.person);
  if(!partner||s.passwords?.[partner.id]?.salt!==staff.revision)return reply({error:'Please sign in again.'},401);
  if(write){
   if(input.action!=='creatorEvidence')return reply({error:'Partner action unavailable.'},403);
   creatorEvidence(s,partner,fields);
   const saved=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(s),row.id,row.version).run();if(!saved.meta.changes)continue;
  }
  return reply({portal:portal(s,partner)});
 }
 const owner=staff?s.people.find((e:any)=>e.id===staff.person&&s.passwords?.[e.id]?.salt===staff.revision):identify(s,user);if(!owner)return reply({error:'Account could not be matched.'},403);
 if(!staff){if(!s.company){if(owner.role!=='Super Admin')return reply({error:'Your Super Admin must complete company registration first.'},403);
 if(!write)return reply({registration:true,email:owner.email,name:owner.name});
 if(input.action!=='register')return reply({error:'Register your company first.'},400);
 const registered:any=register(user,fields);s.company=registered.company;owner.name=fields.admin.trim();s.passwords??={};s.passwords[owner.id]=await credential(fields.password);const saved=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(s),row.id,row.version).run();if(!saved.meta.changes)continue;return reply({registered:true})}
 if(!s.passwords?.[owner.id]&&owner.role==='Super Admin'){if(write&&input.action==='enableLogin'){s.passwords??={};s.passwords[owner.id]=await credential(fields.password);const updated=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(s),row.id,row.version).run();if(!updated.meta.changes)continue;return reply({registered:true})}return reply({enableLogin:true,email:owner.email})}if(registering&&write)return reply({error:'This account already belongs to a company. Sign in or switch accounts to register another company.'},409);return reply({login:true})}
 const as=url.searchParams.get('as');const p=as&&owner.role==='Super Admin'?s.people.find((x:any)=>x.id===as):owner;if(!p)return reply({error:'Profile unavailable.'},404);
 const branch=p.role==='Super Admin'?(url.searchParams.get('branch')||s.company?.branch||p.branch):p.branch;
 if(!branches.includes(branch))return reply({error:'Unknown branch.'},400);
 if(write&&input.action==='outreachEmail'){
  if(!['Super Admin','Sales Manager','Sales Executive'].includes(p.role))return reply({error:'Sales access required.'},403);
  const l=s.opportunities.find((o:any)=>o.id===fields.id&&o.branch===branch&&(p.role!=='Sales Executive'||o.owner===p.id));
  if(!l||!/^\S+@[^\s@]+\.[^\s@]+$/.test(l.contact)||!fields.body?.trim()||fields.body.length>5000)return reply({error:'Choose an opportunity with a contact email and enter the message.'},400);
  const cfg=(env as any);if(!cfg.RESEND_API_KEY||!cfg.OUTREACH_FROM_EMAIL)return reply({error:'Configure the sending mailbox and email API key.'},409);
  const invitation=fields.body+(cfg.BOOKING_URL?'\n\nBook a meeting: '+cfg.BOOKING_URL:'');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.id+'|'+l.id+'|'+invitation));
  const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if(l.outreach?.includes(key))return reply({sent:true});
  const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+cfg.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:cfg.OUTREACH_FROM_EMAIL,to:l.contact,subject:'Meeting invitation · '+s.company.name,text:invitation})});
  if(!mail.ok)return reply({error:'The email provider did not confirm acceptance.'},502);
  (l.outreach??=[]).push(key);const saved=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(s),row.id,row.version).run();if(!saved.meta.changes)continue;return reply({sent:true})
 }
 if(write&&input.action==='research')return reply(await research(p,fields,env));
 let changed=false;
 if(write&&input.action!=='register'&&input.action!=='assistant'){if(typeof input.key!=='string'||input.key.length>80)return reply({error:'A request key is required.'},400);
 const key=owner.id+':'+p.id+':'+input.key;
 if(!s.requests.includes(key)){if(input.action==='staffPassword'){const target=s.people.find((e:any)=>e.id===fields.id);if(!target||!(p.id===target.id||p.role==='Super Admin'||(['HR','HR Manager'].includes(p.role)&&target.role==='Employee'&&target.branch===p.branch)))return reply({error:'Access denied.'},403);
 s.passwords??={};s.passwords[target.id]=await credential(fields.password);
 }else if(partnerAction(s,p,input.action,fields,branch)){
 if(input.action==='partnerCreate'){const partner=s.partners.at(-1);s.passwords??={};s.passwords[partner.id]=await credential(fields.password)}
 }else if(!projectTools(s,p,input.action,fields,branch)&&!careAction(s,p,input.action,fields,branch)&&!commercial(s,p,input.action,fields,branch)&&!delivery(s,p,input.action,fields,branch)&&!setup(s,p,input.action,fields,branch)&&!pipeline(s,p,input.action,fields,branch,activate))act(s,p,input.action,fields,branch);if(input.action==='person'){const target=s.people.at(-1);s.passwords??={};s.passwords[target.id]=await credential(fields.password)}s.requests.push(key);changed=true}}
 if(await issueEmployeeIds(db,s.people))changed=true;
 if(dueCare(s,branch))changed=true;
 if(dueFollowups(s,branch))changed=true;
 if(changed){const unique=['person','link'].includes(input.action)?String(fields.email).trim().toLowerCase():'_unused_';
 const result=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=? AND NOT EXISTS ('+elsewhere+')').bind(JSON.stringify(s),row.id,row.version,row.id,unique).run();
 if(!result.meta.changes){if(await db.prepare(elsewhere).bind(row.id,unique).first())return reply({error:'This sign-in email is already in use.'},409);continue}}
 const data:any=view(s,p,branch);data.staffLogin=!!staff;data.person.employeeCode=p.employeeCode||staffCode(row.id,p.id);if(data.people)data.people=data.people.map((e:any)=>({...e,employeeCode:e.employeeCode||staffCode(row.id,e.id),loginReady:!!s.passwords?.[e.id]}));data.company=s.company||null;data.legacy=!!s.legacy;data.person.jobTitle=s.jobRoles.find((r:any)=>r.id===p.job)?.name||p.role;
 if(p.role==='Super Admin'||['HR','HR Manager'].includes(p.role)){data.departments=s.departments;data.jobRoles=s.jobRoles;data.templates=templates;data.employeeCount=s.people.length-1}
 if(p.role==='Super Admin'||salesRoles.includes(p.role)){data.access.push('sales');data.opportunities=s.opportunities.filter((l:any)=>l.branch===branch&&(p.role!=='Sales Executive'||l.owner===p.id));data.salesTeam=s.people.filter((e:any)=>e.branch===branch&&salesRoles.includes(e.role)).map(({id,name}:any)=>({id,name}))}
 commercialView(s,p,branch,data);deliveryView(s,p,branch,data);if(p.role==='Super Admin')data.workspaceId=row.id;
 if(canResearch(p))data.access.push('research');data.automation=visibleRules(s,p,data);
 projectView(s,p,branch,data);if(data.projectReviews)data.reviewWorkspace=row.id;
 data.partnerships=partnerData(s,p,branch);if(data.partnerships)data.access.push('partners');
 const employeeJob=s.jobRoles.find((j:any)=>j.id===p.job);
 data.departmentManager=p.role!=='Super Admin'&&managerSignIn(p.role,employeeJob);
 data.landing=data.departmentManager?managerHome(p.role,data.access):'home';
 const workflows=available(data);
 const key=(env as unknown as {OPENAI_API_KEY?:string}).OPENAI_API_KEY;
 if(write&&input.action==='assistant'){
  const workflow=fields.workflow??await interpret(fields.prompt,workflows,key);
  return reply({assistantResult:report(data,workflow)});
 }
 data.workflows=workflows;data.aiConfigured=Boolean(key);
 if(owner.role==='Super Admin')data.profiles=s.people.map(({id,name,role,branch}:any)=>({id,name,role,branch}));return reply(data)
 }return reply({error:'Workspace changed. Try again.'},409)
 }catch(err){return reply({error:err instanceof Error?err.message:'Unable to process the operation.'},400)}}
export const GET=(req:Request)=>run(req,false);
export const POST=(req:Request)=>run(req,true);
