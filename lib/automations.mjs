export const rules=[
 {id:'handoff',name:'Client onboarding',access:'clients',trigger:'A client becomes active or a sales opportunity is won.',result:'Website and SEO enter the operations queue. Dispatch assigns each workstream and notifies its owner. Other services use their standard team assignments.'},
 {id:'followup',name:'Sales follow-up reminder',access:'sales',trigger:'An open opportunity reaches its follow-up date.',result:'On the next workspace refresh, notify the sales owner once for that follow-up date.'},
 {id:'stock',name:'Reorder alert',access:'stock',trigger:'A stock issue takes the available quantity to or below its reorder level.',result:'Notify the branch inventory team. Restocking above the threshold allows a future alert.'},
 {id:'receipt',name:'Purchase receipt',access:'stock',trigger:'A purchase order is received.',result:'Increase stock and post the supplier payable.'},
 {id:'payroll',name:'Monthly payroll',access:'people',trigger:'HR generates payroll for a month.',result:'Create individual payslips, notify employees and post the payroll accrual.'},
 {id:'deadline',name:'Task deadline',access:'personal',trigger:'Your open assignment is due within 24 hours or is overdue.',result:'Show a reminder while your workspace is open. Sound plays when enabled.'}
];
export function record(s,rule,branch,detail){s.automationRuns??=[];s.automationRuns.unshift({id:crypto.randomUUID(),rule,branch,detail,date:new Date().toISOString()});s.automationRuns.length=Math.min(s.automationRuns.length,250)}
export function dueFollowups(s,branch,now=new Date()){
 const today=now.toLocaleDateString('en-CA',{timeZone:branch==='Kerala'?'Asia/Kolkata':'Asia/Dubai'});
 let changed=false;for(const l of s.opportunities||[]){if(l.branch!==branch||['Lost','Won'].includes(l.status)||!l.next||l.next>today||l.remindedDate===l.next)continue;
 l.remindedDate=l.next;s.notes.unshift({id:crypto.randomUUID(),person:l.owner,text:'Follow-up due · '+l.name+' · '+l.next,date:now.toISOString(),read:false});record(s,'followup',branch,l.name);changed=true}return changed;
}
export function visibleRules(s,p,data){const selected=rules.filter(r=>p.role==='Super Admin'||r.access==='personal'||data.access.includes(r.access)||(r.id==='handoff'&&data.access.includes('sales')));return {rules:selected,runs:p.role==='Super Admin'?(s.automationRuns||[]).filter(r=>r.branch===data.region).slice(0,35):[]}}
