'use client';
import {useEffect,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {mountPageMotion} from './page-motion.js';

export default function PageMotion({artwork,paths,red}){
  const root=useRef(null),router=useRouter();
  useEffect(()=>{
    const controller=new AbortController();
    const dispose=mountPageMotion({screen:root.current,paths,push:href=>router.push(href),assign:href=>window.location.assign(href),signal:controller.signal});
    return()=>{controller.abort();dispose();};
  },[router,paths]);
  return <div ref={root} className="fn-transition-screen" data-fn-transition-screen aria-hidden="true" style={{'--fn-transition-red':red}}>
    <picture className="fn-transition-art">
      <source media="(max-width: 700px)" srcSet={artwork.mobile}/>
      <img src={artwork.desktop} alt="" decoding="async" fetchPriority="high"/>
    </picture>
  </div>;
}
