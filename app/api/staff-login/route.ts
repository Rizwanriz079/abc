import {managerSignIn} from '../../../lib/services.mjs';
import {env} from 'cloudflare:workers';
import {credential,digest} from '../../../lib/staff-auth.mjs';
const respond=(body:any,status:number,cookie?:string)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':'__Host-fwstaff='+cookie+'; HttpOnly; Secure; SameSite=Lax; Path=/'}:{})}});
export async function POST(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return respond({error:'Invalid origin.'},403);
 const db=env.DB;if(!db)return respond({error:'Storage unavailable.'},503);
 const f=await req.json();
 if(f.logout){const cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-fwstaff=([a-f0-9-]{72})/)?.[1];if(cookie)await db.prepare('DELETE FROM staff_session WHERE token=?').bind(await digest(cookie)).run();return respond({ok:true},200,'; Max-Age=0')}
 const id=String(f.login||'').trim().slice(0,220),password=f.password;
 const denied=()=>respond({error:'Check your login details and selected account type.'},401);
 if(typeof password!=='string'||password.length<12||password.length>128||!id)return denied();
 const window=Math.floor(Date.now()/600000);
 for(const [key,max] of [[id.toLowerCase(),10],[req.headers.get('cf-connecting-ip')||'shared',100]] as const){
 const bucket=window+'-'+await digest(key);const count=await db.prepare('INSERT INTO login_limit(bucket,count) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket).first<{count:number}>();if(!count||count.count>max)return respond({error:'Too many attempts. Try again in ten minutes.'},429)}
 const partnerMode=f.mode==='partner';
 const shortId=f.mode==='employee'&&/^EMP\d{9,}$/i.test(id)?id.toUpperCase():null;
 const match=f.mode==='employee'&&/^FW-(\d+)-(.+)$/i.exec(id);
 if(!partnerMode&&(!['admin','employee'].includes(f.mode)||(f.mode==='employee'?!match&&!shortId:!id.includes('@'))))return denied();
 const row=partnerMode?await db.prepare("SELECT id,data FROM workspace WHERE EXISTS (SELECT 1 FROM json_each(workspace.data,'$.partners') AS m WHERE json_extract(m.value,'$.id')=?) LIMIT 1").bind(id).first<any>():shortId?await db.prepare("SELECT id,data FROM workspace WHERE EXISTS (SELECT 1 FROM json_each(workspace.data,'$.people') AS m WHERE json_extract(m.value,'$.employeeCode')=?) LIMIT 1").bind(shortId).first<any>():match?await db.prepare('SELECT id,data FROM workspace WHERE id=?').bind(Number(match[1])).first<any>():await db.prepare("SELECT id,data FROM workspace WHERE EXISTS (SELECT 1 FROM json_each(workspace.data,'$.people') AS m WHERE lower(json_extract(m.value,'$.email'))=?) LIMIT 1").bind(id.toLowerCase()).first<any>();
 const state=row&&JSON.parse(row.data);const isManager=(p:any)=>managerSignIn(p.role,state.jobRoles?.find((j:any)=>j.id===p.job));const person=partnerMode?state?.partners?.find((p:any)=>p.id===id):state?.people.find((p:any)=>shortId?p.employeeCode===shortId:match?p.id===match[2]:p.email===id.toLowerCase()&&isManager(p));
 if(!partnerMode&&person&&((f.mode==='admin')!==isManager(person)))return denied();
 const existing=person&&state.passwords?.[person.id];const trial=await credential(password,existing?.salt||'unused-login-verifier');if(!existing||trial.hash!==existing.hash)return denied();
 const token=crypto.randomUUID()+crypto.randomUUID();await db.batch([db.prepare('DELETE FROM staff_session WHERE expires<=?').bind(Date.now()),db.prepare('DELETE FROM login_limit WHERE bucket LIKE ?').bind((window-1)+'-%'),db.prepare('INSERT INTO staff_session(token,company,person,revision,expires) VALUES(?,?,?,?,?)').bind(await digest(token),row.id,person.id,existing.salt,Date.now()+8*3600000)]);
 return respond({ok:true},200,token+'; Max-Age=28800')
}
