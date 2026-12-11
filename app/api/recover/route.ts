import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {credential} from '../../../lib/staff-auth.mjs';

export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function recover(req:Request,write:boolean){
 if(write&&req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid request origin.'},403);
 const user=await getChatGPTUser();
 if(!user?.userId)return reply({state:'verify'});
 const db=env.DB;
 const row=await db.prepare("SELECT id,version,data FROM workspace WHERE EXISTS (SELECT 1 FROM json_each(workspace.data,'$.people') m WHERE json_extract(m.value,'$.identity')=? AND json_extract(m.value,'$.role')='Super Admin') LIMIT 1").bind(user.userId).first<{id:number,version:number,data:string}>();
 if(!row)return reply({state:'unmatched'});
 const state=JSON.parse(row.data);
 const owner=state.people.find((p:any)=>p.identity===user.userId&&p.role==='Super Admin');
 if(!owner||!state.company)return reply({state:'unmatched'});
 if(!write)return reply({state:'ready',email:owner.email,company:state.company.name});
 const fields=await req.json() as {password?:string};
 if(typeof fields.password!=='string'||fields.password.length<12||fields.password.length>128)return reply({error:'Choose a password between 12 and 128 characters.'},400);
 state.passwords??={};state.passwords[owner.id]=await credential(fields.password);
 const result=await db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(state),row.id,row.version).run();
 if(!result.meta.changes)return reply({error:'The workspace changed. Please try saving again.'},409);
 return reply({state:'done',email:owner.email});
}
export const GET=(req:Request)=>recover(req,false);
export const POST=(req:Request)=>recover(req,true);
