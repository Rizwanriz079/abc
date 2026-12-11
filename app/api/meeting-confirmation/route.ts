import {env} from 'cloudflare:workers';
import {confirmedMeeting} from '../../../lib/social.mjs';
export async function POST(req:Request){
 const cfg=env as any;if(!cfg.MEETING_WEBHOOK_SECRET||req.headers.get('Authorization')!=='Bearer '+cfg.MEETING_WEBHOOK_SECRET)return new Response('Unauthorized',{status:401});
 try{const data=await req.json() as any;await confirmedMeeting(cfg.DB,data.workspace,data);return Response.json({ok:true})}catch{return Response.json({error:'Invalid booking event.'},{status:400})}
}
