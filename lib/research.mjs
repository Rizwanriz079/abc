const usable=['Super Admin','Sales Manager','Sales Executive','Admin','Operations Manager','Marketing','SEO Specialist'];
export const canResearch=p=>usable.includes(p.role);
export async function research(p,f,env){
 if(!canResearch(p))throw Error('Marketing or sales access required.');
 const topic=String(f.prompt||'').trim().slice(0,4000);
 if(!topic)throw Error('Enter a service, area or client brief.');
 if(f.mode==='prospects'){
  if(!env.GOOGLE_PLACES_KEY)throw Error('Configure GOOGLE_PLACES_KEY to find businesses.');
  const res=await fetch('https://places.googleapis.com/v1/places:searchText',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':env.GOOGLE_PLACES_KEY,'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.websiteUri,places.googleMapsUri'},body:JSON.stringify({textQuery:topic,pageSize:10}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('Google Places could not complete the search.');
  const v=await res.json();return {places:(v.places||[]).map(x=>({name:x.displayName?.text,address:x.formattedAddress,site:x.websiteUri,map:x.googleMapsUri}))};
 }
 if(!env.OPENAI_API_KEY)throw Error('Configure OPENAI_API_KEY for research and campaign drafts.');
 const instructions={keywords:'Suggest grouped SEO keyword ideas by geography, service and buyer intent. Use provided keyword export metrics only. Do not invent search volume or CPC.',campaign:'Propose three affordable campaigns with audience, local angle, channel, production tasks, estimated effort and success metric.',outreach:'Draft one short personal email to the prospect using only supplied facts. Include a meeting invitation and any booking URL supplied. Avoid invented claims.'}[f.mode];
 if(!instructions)throw Error('Select a research workflow.');
 const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL||'gpt-4.1-mini',store:false,instructions,input:topic,max_output_tokens:1100}),signal:AbortSignal.timeout(30000)});
 if(!res.ok)throw Error('OpenAI could not complete the request. Check the server key and billing.');
 const v=await res.json();return {text:v.output.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n')};
}
