'use client';
import {useEffect,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {mountPageMotion,normalizePath} from './page-motion.js';

export default function PageMotion({paths,banners,red}){
  const root=useRef(null),router=useRouter();
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    const warmed=new Set();
    const saveData=navigator.connection?.saveData;
    function warmBanner(href){
      if(saveData)return;
      const url=new URL(href,location.href);
      if(url.origin!==location.origin||url.pathname===location.pathname)return;
      const banner=banners[normalizePath(url.pathname)];
      if(!banner||warmed.has(banner.src))return;
      warmed.add(banner.src);
      const image=new Image();
      image.addEventListener('error',()=>warmed.delete(banner.src),{once:true,signal});
      image.sizes=banner.sizes;
      image.srcset=banner.srcSet;
      image.src=banner.src;
    }
    function warmLink(event){
      const link=event.target.closest?.('a[href]');
      if(link?.closest('.fn-native')&&!link.hasAttribute('download')&&(!link.target||link.target==='_self')){
        warmBanner(link.href);
      }
    }
    document.addEventListener('pointerdown',warmLink,{passive:true,signal});
    document.addEventListener('focusin',warmLink,{signal});
    const dispose=mountPageMotion({
      screen:root.current,paths,push:href=>router.push(href),signal,
      prepare:href=>{
        warmBanner(href);
        if(!saveData)router.prefetch(href);
      },
    });
    return()=>{controller.abort();dispose();};
  },[router,paths,banners]);
  return <div ref={root} className="fn-transition-screen" data-fn-transition-screen aria-hidden="true" style={{'--fn-transition-red':red}}/>;
}
