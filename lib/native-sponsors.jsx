'use client';
import {useEffect, useRef, useState} from 'react';

export default function SponsorSlideshow({slides,lang}) {
  const en=lang==='en';
  const root=useRef(null);
  const [active,setActive]=useState(0);
  const [visited,setVisited]=useState(()=>new Set([0]));
  const [reducedMotion,setReducedMotion]=useState(false);
  const [focused,setFocused]=useState(false);
  const [visible,setVisible]=useState(false);
  const [pageVisible,setPageVisible]=useState(true);
  const [hovering,setHovering]=useState(false);
  useEffect(()=>{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion=()=>setReducedMotion(reduced.matches);
    const updateVisibility=()=>{const menu=document.querySelector('[data-fn-header]')?.dataset.fnMenuState,phase=document.querySelector('[data-fn-transition-screen]')?.dataset.phase;setPageVisible(!document.hidden&&!['open','closing'].includes(menu)&&(!phase||phase==='idle'));};
    updateMotion();updateVisibility();
    reduced.addEventListener('change',updateMotion);
    document.addEventListener('visibilitychange',updateVisibility);
    window.addEventListener('festival:menu-change',updateVisibility);window.addEventListener('festival:motion-change',updateVisibility);
    let observer;
    if('IntersectionObserver' in window){
      observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.1});
      observer.observe(root.current);
    }else setVisible(true);
    return()=>{observer?.disconnect();reduced.removeEventListener('change',updateMotion);document.removeEventListener('visibilitychange',updateVisibility);window.removeEventListener('festival:menu-change',updateVisibility);window.removeEventListener('festival:motion-change',updateVisibility);};
  },[]);
  useEffect(()=>{
    if(reducedMotion||focused||!visible||!pageVisible||hovering||slides.length<2)return;
    const timer=setTimeout(()=>setActive(index=>(index+1)%slides.length),2000);
    return()=>clearTimeout(timer);
  },[active,reducedMotion,focused,visible,pageVisible,hovering,slides.length]);
  useEffect(()=>{if(!visible)return;setVisited(previous=>{const next=new Set(previous);next.add(active);next.add((active+1)%slides.length);return next.size===previous.size?previous:next;});},[active,visible,slides.length]);
  return <div ref={root} className="fn-sponsor-slideshow" data-fn-reveal="media" role="region" aria-roledescription={en?'carousel':'diasshow'}
    aria-label={en?'Festival sponsors':'Festivalens sponsorer'}
    onPointerEnter={e=>{if(e.pointerType==='mouse')setHovering(true);}} onPointerLeave={()=>setHovering(false)}
    onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}>
    <div className="fn-sponsor-stage" aria-live={focused||reducedMotion?'polite':'off'}>
      {slides.map((slide,index)=><div className="fn-sponsor-slide" key={slide.name} data-active={index===active?'true':'false'} aria-hidden={index!==active}>
        {(visited.has(index)||active===index)&&<img src={slide.src} data-original={slide.original} alt={slide.name} loading="lazy" decoding="async"/>}
      </div>)}
    </div>
    <div className="fn-sponsor-dots" role="group" aria-label={en?'Select sponsor':'Vælg sponsor'}>
      {slides.map((slide,index)=><button type="button" key={slide.name} aria-label={slide.name} aria-current={index===active?'true':undefined} onClick={()=>setActive(index)}><span/></button>)}
    </div>
  </div>;
}
