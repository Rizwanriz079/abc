import {env} from 'cloudflare:workers';
import {session} from '../../../lib/staff-auth.mjs';
import {sync} from '../../../lib/social.mjs';
export async function POST(req:Request){
 const cfg=env as any;
 try{const bindings=JSON.parse(cfg.SOCIAL_CLIENTS_JSON||'{}');
 if(cfg.SOCIAL_JOB_SECRET&&req.headers.get('Authorization')==='Bearer '+cfg.SOCIAL_JOB_SECRET){const results=[];for(const [w,clients] of Object.entries(bindings))for(const [id,c] of Object.entries(clients as object)){try{results.push(await sync(cfg,w,id,c))}catch{results.push('Sync failed')}}return Response.json({results})}
 if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Access denied.'},{status:403});
 const auth=await session(req,cfg.DB);if(!auth)return Response.json({error:'Sign in again.'},{status:401});
 const row=await cfg.DB.prepare('SELECT data FROM workspace WHERE id=?').bind(auth.company).first();const s=row&&JSON.parse(row.data);
 if(!s?.people.some((p:any)=>p.id===auth.person&&p.role==='Super Admin'&&s.passwords[p.id]?.salt===auth.revision))return Response.json({error:'Super Admin required.'},{status:403});
 const {client}=await req.json() as any;const c=bindings[auth.company]?.[client];if(!c)return Response.json({error:'Connect this client’s Meta credentials in runtime settings.'},{status:409});
 return Response.json({message:await sync(cfg,auth.company,client,c)});
 }catch(e){return Response.json({error:e instanceof Error?e.message:'Sync unavailable.'},{status:503})}
}
