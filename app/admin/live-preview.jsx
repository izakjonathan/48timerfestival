'use client';
import {useEffect,useRef,useState} from 'react';

export default function LivePreview({route,draft,onSelect,visible}) {
 const frame=useRef(null),host=useRef(null),latest=useRef({route,draft}),selectRef=useRef(onSelect),selectMode=useRef(false);
 const [mode,setMode]=useState('desktop'),[selecting,setSelecting]=useState(false),[ready,setReady]=useState(false),[size,setSize]=useState({width:720,height:700});
 latest.current={route,draft};selectRef.current=onSelect;selectMode.current=selecting;
 const send=()=>{const {route,draft}=latest.current;frame.current?.contentWindow?.postMessage({type:'festival-preview:update',route,document:draft},location.origin);};
 const sendSelect=()=>frame.current?.contentWindow?.postMessage({type:'festival-preview:select-mode',enabled:selectMode.current},location.origin);
 useEffect(()=>{
   if(matchMedia('(max-width:1000px)').matches)setMode('mobile');
   function message(event){
     if(event.origin!==location.origin||event.source!==frame.current?.contentWindow)return;
     if(event.data?.type==='festival-preview:ready'){setReady(true);send();sendSelect();}
     if(event.data?.type==='festival-preview:selected'){selectRef.current(event.data);setSelecting(false);}
   }
   window.addEventListener('message',message);
   let observer;if(host.current&&'ResizeObserver' in window){
     observer=new ResizeObserver(([entry])=>setSize({width:entry.contentRect.width,height:entry.contentRect.height}));
     observer.observe(host.current);
   }
   return()=>{window.removeEventListener('message',message);observer?.disconnect();};
 },[]);
 useEffect(()=>{if(!ready)return;const timeout=setTimeout(send,180);return()=>clearTimeout(timeout);},[route,draft,ready]);
 useEffect(()=>{if(ready)sendSelect();},[selecting,ready]);
 const width=mode==='desktop'?1280:390, scale=Math.min(1,Math.max(1,size.width-20)/width),height=mode==='desktop'?Math.max(800,(size.height-20)/scale):Math.max(740,(size.height-20)/scale);
 return <aside className={'editor-preview'+(visible?' is-visible':'')} aria-label="Live draft preview">
   <div className="editor-preview-bar"><div><strong>Live draft</strong><small>{route} · Not published</small></div><div className="editor-preview-tools">
     <button type="button" aria-pressed={mode==='desktop'} onClick={()=>setMode('desktop')}>Desktop</button><button type="button" aria-pressed={mode==='mobile'} onClick={()=>setMode('mobile')}>Mobile</button>
     <button type="button" aria-pressed={selecting} onClick={()=>setSelecting(v=>!v)}>{selecting?'Pick a section…':'Select section'}</button>
   </div></div>
   <div ref={host} className="editor-preview-stage"><div className="editor-preview-viewport" style={{width:width*scale,height:height*scale}}>
     <iframe title="Live website draft" src="/admin/preview/frame?embedded=1" ref={frame} onLoad={()=>{send();sendSelect();}} style={{width,height,transform:'scale('+scale+')',transformOrigin:'top left'}}/>
   </div></div>
 </aside>
}
