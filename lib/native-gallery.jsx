'use client';
import React,{useState,useEffect,useRef} from 'react';
import {focusStyle} from './editorial.js';
import {localized,optimized} from './native-chrome.jsx';

export default function Gallery({images,lang}) {
  const [active,setActive]=useState(null);
  const dialog=useRef(null);
  const trigger=useRef(null);
  function close(){setActive(null);dialog.current?.close();trigger.current?.focus();}
  function step(direction){setActive(index=>(index+direction+images.length)%images.length);}
  useEffect(()=>{
    if(active!==null && !dialog.current?.open)dialog.current?.showModal();
  },[active]);
  return <>
    <div className="fn-gallery" data-fn-stagger>{images.map((item,index)=><button type="button" className="fn-gallery-picture" data-fn-reveal="media" key={index}
      aria-label={localized(lang,'Åbn billede ','Open photo ')+(index+1)}
      onClick={event=>{trigger.current=event.currentTarget;setActive(index);}}>
      <img src={optimized(item.src,384)} srcSet={[384,640,828].map(w=>optimized(item.src,w)+' '+w+'w').join(', ')} sizes="(max-width: 700px) 45vw, 32vw" data-original={item.src} style={focusStyle(item.focus)} alt={item.alt||localized(lang,'Festivalfoto','Festival photo')} loading="lazy" decoding="async"/>
    </button>)}</div>
    <dialog className="fn-gallery-dialog" aria-label={localized(lang,"Festivalbilleder","Festival photos")} ref={dialog} onCancel={event=>{event.preventDefault();close();}}
      onKeyDown={event=>{if(event.key==='ArrowRight')step(1);if(event.key==='ArrowLeft')step(-1);}}
      onClick={event=>{if(event.target===dialog.current)close();}}>
      {active!==null&&<div className="fn-gallery-view">
        <button className="fn-gallery-close" onClick={close} aria-label={localized(lang,'Luk','Close')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        <button className="fn-gallery-prev" onClick={()=>step(-1)} aria-label={localized(lang,'Forrige billede','Previous photo')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
        <img key={active} src={optimized(images[active].full,1920,85)} data-original={images[active].full} alt={images[active].alt||localized(lang,'Festivalfoto','Festival photo')}/>
        <button className="fn-gallery-next" onClick={()=>step(1)} aria-label={localized(lang,'Næste billede','Next photo')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
        <p>{active+1} / {images.length}{images[active].alt && ' · '+images[active].alt}</p>
      </div>}
    </dialog>
  </>;
}
