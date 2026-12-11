const ops=['Super Admin','Admin','Operations Manager'];
const finance=['Super Admin','Finance','Finance Manager'];
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const uid=()=>crypto.randomUUID();
const stamp=()=>new Date().toISOString();
const date=v=>{check(/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v+'T12:00Z').toISOString().slice(0,10)===v,'Choose a valid date.');return v};
const txt=(v,n=200)=>{check(typeof v==='string'&&v.trim()&&v.length<=n,'Enter a description within the character limit.');return v.trim()};
const money=v=>{const n=Number(v);check(v!==''&&Number.isFinite(n)&&n>=0&&n<=1e9,'Enter a valid amount.');return Math.round(n*100)/100};
export function httpsLink(v){const u=new URL(v);check(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<2000,'Use an HTTPS link.');return u.href}
const note=(s,person,text)=>s.notes.unshift({id:uid(),person,text,date:stamp(),read:false});
export function onLeave(s,id,day){return (s.staffLeave||[]).some(l=>l.owner===id&&l.start<=day&&l.end>=day)}
export function projectTools(s,p,k,f,b){
 if(!['staffLeave','staffReturn','extraQuote','reviewContent','cancelReview','teamEstimate'].includes(k))return false;
 check((k==='teamEstimate'?finance:ops).includes(p.role),'Access denied.');
 const person=id=>s.people.find(e=>e.id===id&&e.branch===b&&e.role!=='Super Admin');
 if(k==='staffLeave'){check(person(f.owner),'Select a branch employee.');date(f.start);date(f.end);check(f.start<=f.end,'End date must follow start.');(s.staffLeave??=[]).push({id:uid(),branch:b,owner:f.owner,start:f.start,end:f.end});return true}
 if(k==='staffReturn'){const i=s.staffLeave?.findIndex(l=>l.branch===b&&l.id===f.id);check(i>=0,'Leave unavailable.');s.staffLeave.splice(i,1);return true}
 const c=s.clients.find(c=>c.id===f.client&&c.branch===b);check(c,'Client unavailable.');
 if(k==='teamEstimate'){(s.teamCosts??={})[c.id]=money(f.amount);return true}
 const reviews=s.projectReviews??=[];
 if(k==='cancelReview'){const r=reviews.find(r=>r.client===c.id&&r.id===f.id&&r.status==='Pending');check(r,'Review unavailable.');r.status='Cancelled';return true}
 const r={id:uid(),token:uid(),branch:b,client:c.id,clientName:c.name,status:'Pending',created:stamp(),expires:Date.now()+30*86400000,by:p.id};
 if(k==='extraQuote'){check(person(f.owner),'Choose a project employee.');Object.assign(r,{kind:'Add-on quotation',title:txt(f.title),price:money(f.price),due:date(f.due),owner:f.owner,number:'EX-'+String(reviews.filter(x=>x.kind==='Add-on quotation').length+1).padStart(5,'0')});check(r.price>0,'Enter the quoted fee.')}
 else{const item=s.calendar?.find(i=>i.client===c.id&&i.id===f.item&&i.status==='Awaiting approval');check(item,'Move the item to Awaiting approval first.');const prior=reviews.filter(x=>x.item===item.id);Object.assign(r,{kind:'Content approval',item:item.id,title:item.title,asset:httpsLink(f.asset),version:prior.length+1});for(const old of prior)if(old.status==='Pending')old.status='Replaced'}
 reviews.unshift(r);return true;
}
export function publicReview(r){const {kind,clientName,title,price,due,number,asset,version,status,comment,branch}=r;return {kind,clientName,title,price,due,number,asset,version,status,comment,currency:branch==='Dubai'?'AED':'INR'}}
export function decide(s,r,decision,message){
 check(r.expires>Date.now()&&r.status==='Pending','This review has closed.');check(['Approved','Changes requested'].includes(decision),'Choose a decision.');
 const comment=decision==='Changes requested'?txt(message,1500):'';
 const c=s.clients.find(c=>c.id===r.client&&c.branch===r.branch);check(c,'Project unavailable.');
 if(r.kind==='Content approval'){const i=s.calendar.find(i=>i.id===r.item&&i.client===r.client);check(i?.status==='Awaiting approval','Content has moved on.');i.status=decision==='Approved'?'Approved':'In production';i.clientFeedback={version:r.version,decision,comment};if(i.owner)note(s,i.owner,i.title+' · '+decision+(comment?' · '+comment:''))}
 else if(decision==='Approved'){
 const t={id:uid(),client:c.id,branch:c.branch,project:c.name,title:r.title,person:r.owner,role:s.people.find(e=>e.id===r.owner)?.role,status:'To do',date:stamp(),due:r.due+'T17:00:00'+(c.branch==='Dubai'?'+04:00':'+05:30'),extraQuote:r.id};
 c.extraDeadline=[c.extraDeadline||'',c.webIntake?.target||'',r.due].sort().at(-1);
 s.tasks.unshift(t);note(s,r.owner,'Approved extra work · '+r.title);
 }
 r.status=decision;r.comment=comment;r.decidedAt=stamp();note(s,r.by,c.name+' · '+r.title+' · '+decision);
}
export function projectView(s,p,b,d){
 if(ops.includes(p.role)){
 d.staffLeave=(s.staffLeave||[]).filter(x=>x.branch===b);d.projectReviews=(s.projectReviews||[]).filter(x=>x.branch===b);
 }
 if(!finance.includes(p.role))return;
 d.profitClients=s.clients.filter(c=>c.branch===b).map(c=>{
 const q=s.documents?.find(q=>q.client===c.id&&q.type==='Quotation'&&q.status==='Accepted');
 const extra=(s.projectReviews||[]).filter(r=>r.client===c.id&&r.kind==='Add-on quotation'&&r.status==='Approved').reduce((n,r)=>n+r.price,0);
 const fees=(s.partnerFees||[]).filter(x=>x.client===c.id),sum=rows=>rows.reduce((n,x)=>n+x.amount,0);
 const creator=sum((s.creatorBookings||[]).filter(x=>x.client===c.id)),commission=sum(fees.filter(x=>x.kind==='Commission'));
 const team=s.teamCosts?.[c.id]??null,fee=(q?.total??c.value??0)+extra;
 return {id:c.id,name:c.name,fee,extra,creator,commission,team,profit:team===null?null:Math.round((fee-creator-commission-team)*100)/100,renew:c.term?.renew,status:c.term?.resolved,open:s.tasks.filter(t=>t.client===c.id&&t.status!=='Done'&&!t.calendar).length+(s.calendar||[]).filter(i=>i.client===c.id&&i.status!=='Published').length};
 });
}
export function creatorEvidence(s,p,f){
 const b=s.creatorBookings?.find(b=>b.id===f.id&&b.partner===p.id&&b.branch===p.branch&&b.status==='Booked');check(b,'Open booking unavailable.');
 const draft=f.draft?httpsLink(f.draft):'',live=f.live?httpsLink(f.live):'',image=f.image||'';
 check(draft||live,'Add a draft or published link.');check(typeof image==='string'&&image.length<=30000&&(!image||/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)),'Invalid results image.');
 b.evidence={draft,live,image,submitted:stamp()};
}
