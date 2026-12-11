'use client';
import React,{useEffect,useState} from 'react';
export default function Splash(){
 const [visible,show]=useState(false);
 useEffect(()=>{try{if(sessionStorage.getItem('fw-entry')||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;sessionStorage.setItem('fw-entry','1')}catch{return}
 show(true);const t=setTimeout(()=>show(false),850);return()=>clearTimeout(t)},[]);
 return visible?<div className="fw-splash" role="status" aria-label="Opening Formworks"><span>F</span><b>Formworks</b></div>:null;
}
