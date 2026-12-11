const aliases={
 name:'client name|company name|project name|client is|client called|client named|ക്ലയന്റിന്റെ പേര്|ക്ലയന്റ് പേര്|കമ്പനിയുടെ പേര്|കമ്പനി പേര്|പേര്|description|വിവരണം',
 contact:'phone number|phone|contact|email|ഫോൺ നമ്പർ|ഫോൺ|മൊബൈൽ|ഇമെയിൽ',
 scope:'service|സർവീസ്|സേവനം',
 value:'budget|worth|amount|value|ബജറ്റ്|തുക',
 next:'follow up|follow-up|ഫോളോ അപ്പ്|ഫോളോഅപ്പ്'
};
const all=Object.values(aliases).join('|');
export function quickDraft(text,day){
 const s=text.replace(/[൦-൯]/g,ch=>String(ch.charCodeAt(0)-0xD66));
 const fields={};for(const [k,pattern] of Object.entries(aliases)){
 const m=s.match(new RegExp('(?:'+pattern+')\\s*(?:is\\s+|ആണ്\\s+|[:=]\\s*)?(.+?)(?=\\s+(?:'+all+')|[,;\\n]|$)','iu'));
 if(m)fields[k]=m[1].trim().replace(/[.。]+$/,'');
 }
 const phone=s.match(/(?:\+?\d[\s()-]*){9,15}/),email=s.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
 fields.contact=email?.[0]||phone?.[0]?.trim()||fields.contact||'';
 const amount=s.match(/(?:budget|worth|amount|value|ബജറ്റ്|തുക|₹|AED|INR)\s*(?:is\s+)?(?:₹|rs\.?|INR|AED)?\s*([\d,]+(?:\.\d+)?)/i)||s.match(/([\d,]+(?:\.\d+)?)\s*(?:rupees|dirhams|രൂപ|ദിർഹം)/i);
 fields.value=amount?amount[1].replaceAll(',',''):'';
 if(!fields.name){const m=s.match(/(?:i have a client|new client|പുതിയ ക്ലയന്റ്)\s+(?:named\s+|called\s+)?([^,.;\n]+?)(?=\s+(?:for|who|needs|phone|budget|wants)|[,.;\n]|$)/i);fields.name=m?.[1]?.trim()||''}
 for(const [pattern,service] of [[/social media|സോഷ്യൽ മീഡിയ/i,'Social media management'],[/website|വെബ്സൈറ്റ്|വെബ്‌സൈറ്റ്/i,'Website development'],[/\bseo\b|എസ്.?ഇ.?ഒ/i,'SEO only']])if(pattern.test(s)){fields.scope=service;break}
 const explicit=s.match(/\b\d{4}-\d\d-\d\d\b/);
 fields.next=explicit?.[0]||'';if(!fields.next&&/tomorrow|നാളെ/i.test(s)){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);fields.next=d.toISOString().slice(0,10)}else if(!fields.next&&/today|ഇന്ന്/i.test(s))fields.next=day;
 return fields;
}
