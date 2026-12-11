const sales=['Super Admin','Sales Manager'];
const marketing=['Super Admin','Marketing','Social Media Manager','Operations Manager'];
const finance=['Super Admin','Finance','Finance Manager'];
const requireValue=(condition,message)=>{if(!condition)throw Error(message)};
function text(value,label){requireValue(typeof value==='string'&&value.trim()&&value.length<=200,'Enter a valid '+label+'.');return value.trim()}
function amount(value){const n=Number(value);requireValue(Number.isFinite(n)&&n>0&&n<=1e9,'Enter a positive amount.');return round(n)}
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const local=(rows,branch)=>(rows||[]).filter(row=>row.branch===branch);
const agreementFor=(s,c)=>(s.referrals||[]).find(a=>a.branch===c.branch&&(a.target===c.id||a.target===c.opportunity));
function entry(s,branch,desc,debit,credit,amount){s.journal.unshift({id:crypto.randomUUID(),branch,date:new Date().toISOString(),desc,debit,credit,amount})}
function accrue(s,partner,client,branch,kind,description,n){
 const fee={id:crypto.randomUUID(),partner,client:client.id,clientName:client.name,branch,kind,description,amount:n,status:'Payable',date:new Date().toISOString()};
 (s.partnerFees??=[]).unshift(fee);
 entry(s,branch,description,kind==='Commission'?'Referral commission expense':'Creator promotion expense','Partner payables',n);
}
export function accrueReferral(s,clientId,paid){
 const c=s.clients.find(x=>x.id===clientId);if(!c)return;
 const a=agreementFor(s,c);if(!a)return;
 a.collected=round((a.collected||0)+paid);
 const earned=a.type==='Fixed'?a.rate:round(a.collected*a.rate/100);
 const due=round(earned-(a.earned||0));if(due<=0)return;
 accrue(s,a.partner,c,c.branch,'Commission','Referral · '+c.name,due);a.earned=earned;
}
export function partnerAction(s,p,k,f,branch){
 if(!['partnerCreate','partnerRefer','creatorBooking','creatorApprove','partnerPay'].includes(k))return false;
 const permissions={partnerCreate:['Super Admin'],partnerRefer:sales,creatorBooking:marketing,creatorApprove:marketing,partnerPay:finance};
 requireValue(permissions[k].includes(p.role),'Partner action unavailable for this role.');
 const org=local(s.partners,branch),clients=local(s.clients,branch);
 if(k==='partnerCreate'){
  requireValue(['Reseller','Freelancer','Blogger / creator'].includes(f.type),'Choose a partner type.');
  const id='PT-'+crypto.randomUUID();(s.partners??=[]).push({id,branch,name:text(f.name,'partner name'),type:f.type});return true;
 }
 if(k==='partnerRefer'||k==='creatorBooking'){
  const partner=org.find(x=>x.id===f.partner);requireValue(partner,'Choose a partner in this branch.');
  if(k==='partnerRefer'){
   const candidates=[...clients,...local(s.opportunities,branch).filter(x=>!x.client)];
   const c=candidates.find(x=>x.id===f.target);requireValue(c&&!agreementFor(s,c),'Choose a client or open opportunity without a referral agreement.');
   const rate=amount(f.rate);requireValue(['Fixed','Percent'].includes(f.type)&&(f.type!=='Percent'||rate<=100),'Choose a valid commission.');
   (s.referrals??=[]).push({partner:partner.id,target:c.id,branch,type:f.type,rate});return true;
  }
  const c=clients.find(x=>x.id===f.target);requireValue(c,'Choose a client.');
  const due=text(f.due,'delivery date');requireValue(/^\d{4}-\d{2}-\d{2}$/.test(due),'Choose a delivery date.');
  (s.creatorBookings??=[]).unshift({id:crypto.randomUUID(),partner:partner.id,client:c.id,branch,description:text(f.description,'product and deliverable'),amount:amount(f.amount),due,status:'Booked'});return true;
 }
 if(k==='creatorApprove'){
  const b=local(s.creatorBookings,branch).find(x=>x.id===f.id);requireValue(b&&b.status==='Booked','Booking already approved or unavailable.');
  requireValue(b.evidence?.live,'The creator must submit a published link before approval.');
  const c=clients.find(x=>x.id===b.client);requireValue(c,'Client unavailable.');
  accrue(s,b.partner,c,branch,'Promotion',b.description,b.amount);b.status='Approved';return true;
 }
 const fee=local(s.partnerFees,branch).find(x=>x.id===f.id);requireValue(fee&&fee.status==='Payable','Payment already recorded or unavailable.');
 fee.reference=text(f.reference,'payment reference');fee.status='Paid';fee.paidAt=new Date().toISOString();fee.paidBy=p.id;
 entry(s,branch,fee.description+' · '+fee.reference,'Partner payables','Cash',fee.amount);return true;
}
export function portal(s,p){
 const clients=local(s.clients,p.branch).filter(c=>agreementFor(s,c)?.partner===p.id).map(c=>({name:c.name,status:c.status}));
 const leads=local(s.opportunities,p.branch).filter(c=>!c.client&&agreementFor(s,c)?.partner===p.id).map(c=>({name:c.name,status:c.status}));
 const fees=local(s.partnerFees,p.branch).filter(x=>x.partner===p.id).map(({kind,description,amount,status,clientName})=>({kind,description,amount,status,clientName}));
 const bookings=local(s.creatorBookings,p.branch).filter(x=>x.partner===p.id).map(({id,client,description,amount,due,status,evidence})=>({id,evidence,clientName:s.clients.find(c=>c.id===client)?.name,description,amount,due,status}));
 return {name:p.name,branch:p.branch,clients,leads,fees,bookings};
}
export function partnerData(s,p,branch){
 const canRefer=sales.includes(p.role),canBook=marketing.includes(p.role),canPay=finance.includes(p.role);
 if(!canRefer&&!canBook&&!canPay)return null;
 const agreements=canRefer?local(s.referrals,branch).map(a=>({...a,name:[...s.clients,...s.opportunities].find(c=>c.id===a.target)?.name})):[];
 return {canRefer,canBook,canPay,agreements,partners:local(s.partners,branch),clients:local(s.clients,branch).map(c=>({id:c.id,name:c.name,referred:!!agreementFor(s,c)})),leads:canRefer?local(s.opportunities,branch).filter(x=>!x.client).map(c=>({id:c.id,name:c.name,referred:!!agreementFor(s,c)})):[],fees:canPay?local(s.partnerFees,branch):[],bookings:canBook?local(s.creatorBookings,branch):[]};
}
