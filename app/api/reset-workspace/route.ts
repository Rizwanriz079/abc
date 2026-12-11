import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
export const dynamic='force-dynamic';
const ownerRow="EXISTS (SELECT 1 FROM json_each(workspace.data,'$.people') m WHERE json_extract(m.value,'$.identity')=? AND json_extract(m.value,'$.role')='Super Admin')";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 const user=await getChatGPTUser();if(!user?.userId)return reply({state:'verify'});
 const row=await env.DB.prepare("SELECT id,version,json_extract(data,'$.company.name') AS name FROM workspace WHERE "+ownerRow+" LIMIT 1").bind(user.userId).first();
 return reply(row?{state:'ready',id:row.id,version:row.version,company:row.name}:{state:'empty'});
}
export async function POST(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin.'},403);
 const user=await getChatGPTUser();if(!user?.userId)return reply({error:'Verify the owner account first.'},401);
 const f=await req.json() as {id:number,version:number};
 if(!Number.isSafeInteger(f.id)||!Number.isSafeInteger(f.version))return reply({error:'Reload the reset page.'},400);
 const where='id=? AND version=? AND '+ownerRow, args=[f.id,f.version,user.userId];
 // Reserve the numeric ID after erasure so old integration bindings cannot address a future company.
 const result=await env.DB.batch([
  env.DB.prepare('DELETE FROM staff_session WHERE company=? AND EXISTS (SELECT 1 FROM workspace WHERE '+where+')').bind(f.id,...args),
  env.DB.prepare("UPDATE workspace SET data='{}',version=version+1 WHERE "+where).bind(...args)
 ]);
 if(!result[1].meta.changes)return reply({error:'Workspace changed. Reload to see its current state.'},409);
 return Response.json({state:'empty'},{headers:{'Cache-Control':'no-store','Set-Cookie':'__Host-fwstaff=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'}});
}
