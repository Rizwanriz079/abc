const utf=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
export const digest=async text=>hex(await crypto.subtle.digest('SHA-256',utf.encode(text)));
export async function credential(password,salt=crypto.randomUUID()){
 if(typeof password!=='string'||password.length<12||password.length>128)throw Error('Use a password between 12 and 128 characters.');
 let bytes=utf.encode(password);
 for(let i=0;i<6;i++){const key=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveBits']);bytes=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:utf.encode(salt+':'+i),iterations:100000},key,256))}
 return {salt,hash:hex(bytes)};
}
export const staffCode=(company,id)=>'FW-'+company+'-'+id;
export async function session(req,db){
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-fwstaff=([a-f0-9-]{72})(?:;|$)/)?.[1];if(!token)return null;
 return db.prepare('SELECT company,person,revision FROM staff_session WHERE token=? AND expires>?').bind(await digest(token),Date.now()).first();
}
