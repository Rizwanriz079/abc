import {careEvents,localDay} from './client-care.mjs';
import {makeReport} from './delivery.mjs';
const norm=v=>String(v||'').split(/[?#]/)[0].replace(/\/$/,'');
async function update(db,id,fn){
 for(let round=0;round<5;round++){
  const row=await db.prepare('SELECT version,data FROM workspace WHERE id=?').bind(id).first();if(!row)throw Error('Workspace unavailable.');
  const s=JSON.parse(row.data),result=fn(s);if(result===false)return false;
  if((await db.prepare('UPDATE workspace SET version=version+1,data=? WHERE id=? AND version=?').bind(JSON.stringify(s),id,row.version).run()).meta.changes)return result;
 }throw Error('Workspace busy.');
}
export async function confirmedMeeting(db,workspace,event){
 return update(db,workspace,s=>{
  const l=s.opportunities.find(o=>o.id===event.opportunity);
  if(!l||!event.id||!Number.isFinite(Date.parse(event.start)))throw Error('Invalid booking or opportunity.');
  s.meetings??=[];if(s.meetings.some(m=>m.booking===event.id))return false;
  s.meetings.unshift({booking:String(event.id).slice(0,200),opportunity:l.id,start:new Date(event.start).toISOString()});
  s.notes.unshift({id:crypto.randomUUID(),person:l.owner,text:'Meeting confirmed · '+l.name+' · '+new Date(event.start).toISOString(),date:new Date().toISOString(),read:false});return true;
 });
}
const numeric=v=>/^\d+$/.test(v);
export async function sync(env,w,id,cfg={}){
 const db=env.DB;
 const graph=async(path,token,body)=>{
  if(!/^v\d+\.\d+$/.test(env.META_GRAPH_VERSION||''))throw Error('Set META_GRAPH_VERSION.');
  const res=await fetch('https://graph.facebook.com/'+env.META_GRAPH_VERSION+'/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('Meta HTTP '+res.status);return res.json();
 };
 const media=[];for(const [account,edge,fields] of [[cfg.instagramId,'media','id,permalink,caption,timestamp,like_count,comments_count'],[cfg.pageId,'published_posts','id,permalink_url,message,created_time']]){
  if(!account)continue;if(!numeric(account))throw Error('Invalid platform account.');
  const r=await graph(account+'/'+edge+'?limit=50&fields='+fields,cfg.pageToken);for(const v of r.data||[])media.push({id:v.id,text:v.caption||v.message||'',url:v.permalink||v.permalink_url,at:v.timestamp||v.created_time,likes:v.like_count});
 }
 const data=await update(db,w,s=>{
  const c=s.clients.find(x=>x.id===id);if(!c)throw Error('Client unavailable.');const items=(s.calendar||[]).filter(i=>i.client===id),pending=[];c.outbox??={};c.tracked=[];
  for(const m of media){const i=items.find(i=>m.url&&(norm(m.url)===norm(i.link)||m.text.toLowerCase().includes('#'+i.tag.toLowerCase())));
   if(!i){c.tracked.push({url:m.url,at:m.at});continue}
   Object.assign(i,{verified:true,link:m.url,publishedAt:m.at,status:'Published',likes:m.likes});const t=s.tasks.find(t=>t.calendar===i.id);if(t)t.status='Done';
   if(c.socialSettings?.updates)pending.push({key:m.id,text:c.name+' · Published '+m.at+' · '+m.url});
  }
  const q=s.documents?.find(d=>d.id===c.quote),interval=(Number(q?.reportDays)||7)*86400000,start=Date.parse((q?.start||'')+'T00:00:00'+(c.branch==='Dubai'?'+04:00':'+05:30')),n=Math.floor((Date.now()-start)/interval);
  if(q&&c.socialSettings?.reports&&n>=1){const end=start+n*interval;c.lastReport=makeReport(s,c,end);pending.push({key:'report-'+end,text:c.lastReport.text.slice(0,900).replace(/\s+/g,' ')})}
  if(c.term?.clientAlerts)pending.push(...careEvents(c,localDay(c.branch)));
  const send=pending.filter(m=>!c.outbox[m.key]&&c.socialSettings?.consent&&numeric(cfg.phoneId)&&cfg.waToken&&cfg.template&&/^\+?[1-9]\d{7,14}$/.test(q?.phone||''));
  for(const m of send)c.outbox[m.key]='Sending';if(cfg.instagramId||cfg.pageId)c.sync=new Date().toISOString();
  const jobs=items.filter(i=>i.status==='Scheduled'&&i.channel&&i.asset&&(!i.publishState||i.publishState==='Processing')&&Date.parse(i.publish+'T'+i.time+':00'+(c.branch==='Dubai'?'+04:00':'+05:30'))<=Date.now()&&(i.channel==='Instagram'?numeric(cfg.instagramId):numeric(cfg.pageId)));
  for(const i of jobs)i.publishState='Submitting';
  return {send,phone:q?.phone,jobs:jobs.map(i=>({...i}))};
 });
 for(const i of data.jobs){
  let result={publishState:'Check platform before retrying'};
  try{const caption=(i.brief||i.title)+' #'+i.tag;
   if(i.channel==='Instagram'){
    const container=i.container||(await graph(cfg.instagramId+'/media',cfg.pageToken,{caption,...(i.kind==='Reel'?{media_type:'REELS',video_url:i.asset}:{image_url:i.asset})})).id;
    const state=await graph(container+'?fields=status_code',cfg.pageToken);
    if(state.status_code==='FINISHED'){const r=await graph(cfg.instagramId+'/media_publish',cfg.pageToken,{creation_id:container});result={publishState:'Submitted to Instagram',providerId:r.id,container}}
    else result={publishState:state.status_code==='IN_PROGRESS'?'Processing':'Check platform before retrying',container};
   }else{if(i.kind==='Reel')throw Error('Publish Facebook reels in Meta and track by hashtag.');
    const r=await graph(cfg.pageId+'/photos',cfg.pageToken,{url:i.asset,caption,published:true});result={publishState:'Submitted to Facebook',providerId:r.post_id||r.id}}
  }catch{/* Keep uncertain sends held for review. */}
  await update(db,w,s=>Object.assign(s.calendar.find(x=>x.id===i.id),result));
 }
 for(const m of data.send){let status='Check provider delivery';try{const r=await graph(cfg.phoneId+'/messages',cfg.waToken,{messaging_product:'whatsapp',to:data.phone.replace(/^\+/,''),type:'template',template:{name:cfg.template,language:{code:cfg.language||'en_US'},components:[{type:'body',parameters:[{type:'text',text:m.text}]}]}});if(r.messages?.length)status='Accepted by WhatsApp'}catch{}
  await update(db,w,s=>{const c=s.clients.find(c=>c.id===id);c.outbox[m.key]=status;c.sendState=status;return true});
 }return 'Checked '+media.length+' recent publications.';
}
