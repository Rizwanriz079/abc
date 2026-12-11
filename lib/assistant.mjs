const commands = {
  work: {label:'My work', description:'List my open assignments'},
  sales: {label:'Sales follow-ups', description:'Show open opportunities and follow-up dates', access:'sales'},
  stock: {label:'Stock alerts', description:'Find materials at or below their reorder level', access:'stock'},
  finance: {label:'Outstanding invoices', description:'List invoice balances due', access:'finance'},
  onboard: {label:'Onboard a client', description:'Select a proposal to activate and assign delivery tasks', access:'clients'}
};
export function available(data) {
  return Object.entries(commands).filter(([,cmd])=>!cmd.access||data.access.includes(cmd.access))
    .map(([id,cmd])=>({id,label:cmd.label,description:cmd.description}));
}
export function report(data,id) {
  const cmd=available(data).find(cmd=>cmd.id===id);
  if(!cmd)throw Error('This workflow is unavailable for your role.');
  const currency=data.region==='Dubai'?'AED':'INR';
  let items=[];
  if(id==='work')items=data.tasks.filter(t=>t.person===data.person.id&&t.status!=='Done').map(t=>({
    label:t.title, detail:t.project+' · '+t.status, action:'task', fields:{id:t.id,status:t.status==='To do'?'In progress':'Done'}, button:t.status==='To do'?'Start task':'Complete task'}));
  if(id==='sales')items=data.opportunities.filter(l=>!['Won','Lost'].includes(l.status)).sort((a,b)=>a.next.localeCompare(b.next)).map(l=>({label:l.name,detail:l.status+' · Follow up '+l.next}));
  if(id==='stock')items=data.stock.filter(i=>i.qty<=i.min).map(i=>({label:i.name,detail:i.qty+' '+i.unit+' on hand · Reorder level '+i.min}));
  if(id==='finance')items=data.bills.filter(i=>i.amount>i.paid).map(i=>({label:i.name,detail:currency+' '+(i.amount-i.paid).toLocaleString(undefined,{maximumFractionDigits:2})+' due'}));
  if(id==='onboard')items=data.clients.filter(c=>c.status==='Proposal').map(c=>({label:c.name,detail:c.scope,action:'activate',fields:{id:c.id},button:'Review activation'}));
  return {id,label:cmd.label,items};
}
export async function interpret(prompt,choices,key,fetcher=fetch){
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>800)throw Error('Enter a request of 1–800 characters.');
  if(!key)throw Error('Connect OpenAI to enable custom requests. Quick workflows are available.');
  const ids=[...choices.map(c=>c.id),'unsupported'];
  const response=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    signal:AbortSignal.timeout(20000),body:JSON.stringify({model:'gpt-4.1-mini',store:false,max_output_tokens:100,
      instructions:'Choose the one workflow that answers the request. Return unsupported for any other purpose. Workflows: '+choices.map(c=>c.id+' = '+c.description).join('. '),
      input:prompt,text:{format:{type:'json_schema',name:'workflow',strict:true,schema:{type:'object',additionalProperties:false,required:['workflow'],properties:{workflow:{type:'string',enum:ids}}}}}})});
  if(!response.ok)throw Error(response.status===429?'OpenAI usage limit reached. Try a quick workflow.':'OpenAI could not process the request. Check the server connection.');
  const data=await response.json();let value;
  try{value=JSON.parse(data.output.flatMap(i=>i.content||[]).find(c=>c.type==='output_text').text).workflow}catch{throw Error('OpenAI returned an incomplete response. Try a quick workflow.')}
  if(!ids.includes(value)||value==='unsupported')throw Error('Choose one of the available workflows or describe that workflow in your own words.');
  return value;
}
