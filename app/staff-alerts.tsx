'use client';
import React,{useEffect,useRef,useState} from 'react';

type Notice={text:string;target:'work'|'notes'};
type Task={id:string;title:string;due?:string;status:string};
type Note={id:string;text:string;read:boolean};
type Props={tasks:Task[];notes:Note[];employee:string;settings:boolean;onWork:()=>void;onNotes:()=>void};

function tone(audio:AudioContext|null){
 if(audio?.state!=='running')return;
 const osc=audio.createOscillator(),gain=audio.createGain();
 osc.frequency.value=740;osc.connect(gain);gain.connect(audio.destination);
 gain.gain.setValueAtTime(.08,audio.currentTime);
 gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.22);
 osc.start();osc.stop(audio.currentTime+.22);
}

export default function StaffAlerts({tasks,notes,employee,settings,onWork,onNotes}:Props){
 const key='formworks.sound.'+employee;
 const [sound,setSound]=useState(true),[notice,setNotice]=useState<Notice|null>(null);
 const enabled=useRef(true),audio=useRef<AudioContext|null>(null);
 const previous=useRef<Set<string>|null>(null),reminded=useRef(new Set<string>());
 function unlock(){
  if(!enabled.current)return;
  const Audio=window.AudioContext||(window as any).webkitAudioContext;
  if(!Audio)return;
  try{audio.current??=new Audio();if(audio.current!.state!=='running')void audio.current!.resume().catch(()=>{});}catch{}
 }
 useEffect(()=>{
  try{enabled.current=localStorage.getItem(key)!=='off'}catch{}
  setSound(enabled.current);
  window.addEventListener('click',unlock);window.addEventListener('keydown',unlock);
  return ()=>{window.removeEventListener('click',unlock);window.removeEventListener('keydown',unlock);const old=audio.current;audio.current=null;if(old)void old.close().catch(()=>{});};
 },[key]);
 useEffect(()=>{
  const pending=tasks.filter(t=>t.status!=='Done'),unread=notes.filter(n=>!n.read);
  const ids=new Set([...pending.map(t=>'t'+t.id),...unread.map(n=>'n'+n.id)]);
  const prior=previous.current;previous.current=ids;
  const newNote=prior&&unread.find(n=>!prior.has('n'+n.id));
  const newTask=prior&&pending.find(t=>!prior.has('t'+t.id));
  function check(arrival?:Notice){
   const now=Date.now();
   const fresh=pending.filter(t=>{
    const due=Date.parse(t.due||'');if(!Number.isFinite(due)||due-now>86400000)return false;
    const id=[t.id,t.due,due<=now].join('|');if(reminded.current.has(id))return false;
    reminded.current.add(id);return true;
   });
   const first=fresh[0];
   const event:Notice|undefined=first?{target:'work',text:(Date.parse(first.due!)<=now?'Overdue: ':'Due within 24 hours: ')+first.title+(fresh.length>1?' (+'+(fresh.length-1)+' more)':'')}:arrival;
   if(event){setNotice(event);if(enabled.current)tone(audio.current);}
  }
  check(newNote?{text:newNote.text,target:'notes'}:newTask?{text:'New assignment: '+newTask.title,target:'work'}:undefined);
  const timer=setInterval(()=>check(),30000);return ()=>clearInterval(timer);
 },[tasks,notes]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(null),12000);return ()=>clearTimeout(timer)},[notice]);
 function toggle(){const next=!enabled.current;enabled.current=next;setSound(next);try{localStorage.setItem(key,next?'on':'off')}catch{}if(next)unlock();}
 return <>{settings&&<button type="button" className="link sound-toggle" aria-pressed={sound} onClick={toggle}>{sound?'Mute notification sounds':'Enable notification sounds'}</button>}
 {notice&&<div className="deadline-toast" role="status">{notice.text}
 <button onClick={()=>{setNotice(null);if(notice.target==='work')onWork();else onNotes();}}>{notice.target==='work'?'View work':'Open inbox'}</button>
 <button aria-label="Dismiss alert" onClick={()=>setNotice(null)}>×</button></div>}</>;
}
