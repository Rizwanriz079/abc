import {env} from 'cloudflare:workers';
import {decide,publicReview} from '../../../lib/project-tools.mjs';
const reply=(body:any,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function handle(req:Request){
 const id=new URL(req.url).searchParams.get('workspace');
 const token=req.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!id||!/^\d+$/.test(id)||!token||!/^[a-f0-9-]{36}$/.test(token))return reply({error:'Review link unavailable.'},404);
 const write=req.method==='POST';if(write&&req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin.'},403);
 try{const f=write?await req.json():{};
 for(let retry=0;retry<4;retry++){
 const row=await env.DB.prepare('SELECT data,version FROM workspace WHERE id=?').bind(id).first<any>();const s=row&&JSON.parse(row.data);
 const r=s?.projectReviews?.find((r:any)=>r.token===token);
 if(!r||r.expires<=Date.now()||['Replaced','Cancelled'].includes(r.status))return reply({error:'This link has expired or was replaced.'},404);
 if(!write)return reply(publicReview(r));
 decide(s,r,f.decision,f.comment);const result=await env.DB.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(s),id,row.version).run();if(result.meta.changes)return reply(publicReview(r));
 }return reply({error:'Please refresh and try again.'},409)
 }catch(e){return reply({error:e instanceof Error?e.message:'Cannot save decision.'},400)}
}
export const GET=handle;export const POST=handle;
