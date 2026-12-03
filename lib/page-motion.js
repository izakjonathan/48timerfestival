// A bounded, in-place landing-page entrance and a separate route-navigation timeline.
export const PAGE_MOTION={cover:320,exit:430,entry:800,timeout:8000};
export const LANDING_INTRO={maxWait:1200,duration:1700};

export function normalizePath(path){return '/'+path.split('/').filter(Boolean).join('/')+(path.split('/').filter(Boolean).length?'/':'');}
export function festivalRoute(path,paths){
  const normalized=normalizePath(path);
  return paths.includes(normalized)||/^\/(?:en\/)?program\/event\/[a-f0-9-]{36}\/$/i.test(normalized);
}
export function motionDestination(href,current,paths){
  let target,source;
  try{target=new URL(href,current);source=new URL(current);}catch{return null;}
  const targetPath=normalizePath(target.pathname),sourcePath=normalizePath(source.pathname);
  if(target.origin!==source.origin||!['http:','https:'].includes(target.protocol)||!festivalRoute(targetPath,paths))return null;
  if(targetPath===sourcePath||targetPath.startsWith('/en/')!==sourcePath.startsWith('/en/'))return null;
  return {path:targetPath,relative:target.pathname+target.search+target.hash};
}

export const bootScript=`(()=>{try{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),h=document.documentElement;
 const path=location.pathname.replace(/\\/+$/,'')||'/';
 if(reduced.matches||!['/','/en'].includes(path))return;
 // A language switch is a normal document load. Show the translated homepage immediately.
 if(document.referrer){
   const from=new URL(document.referrer),english=value=>/^\\/en(?:\\/|$)/.test(value);
   if(from.origin===location.origin&&english(from.pathname)!==english(path))return;
 }
 let wait=0,settle=0;
 const cleanup=()=>{clearTimeout(wait);clearTimeout(settle);delete h.dataset.fnLandingIntro;
   document.removeEventListener('load',onLoad,true);document.removeEventListener('DOMContentLoaded',check);
   window.removeEventListener('scroll',onScroll);window.removeEventListener('pageshow',onShow);reduced.removeEventListener?.('change',onReduced);};
 const start=()=>{if(h.dataset.fnLandingIntro==='active')return;if(h.dataset.fnLandingIntro!=='waiting'){cleanup();return;}
   clearTimeout(wait);h.dataset.fnLandingIntro='active';
   settle=setTimeout(cleanup,${LANDING_INTRO.duration});};
 const ready=image=>{if(image?.decode){image.decode().then(start,()=>{});}else start();};
 const check=()=>{const image=document.querySelector('.fn-home-poster img');if(image?.complete&&image.naturalWidth>0)ready(image);};
 const onLoad=event=>{if(event.target.matches?.('.fn-home-poster img'))ready(event.target);};
 const onScroll=()=>{if(h.dataset.fnLandingIntro==='waiting'&&window.scrollY>64)cleanup();};
 const onShow=event=>{if(event.persisted||window.scrollY>64)cleanup();};
 const onReduced=()=>{if(reduced.matches)cleanup();};
 h.dataset.fnLandingIntro='waiting';
 document.addEventListener('load',onLoad,true);document.addEventListener('DOMContentLoaded',check,{once:true});
 window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('pageshow',onShow);
 reduced.addEventListener?.('change',onReduced);
 wait=setTimeout(cleanup,${LANDING_INTRO.maxWait});check();
}catch{delete document.documentElement.dataset.fnLandingIntro;}})()`;

export function mountPageMotion({screen,paths,push,prepare=()=>{},signal}) {
  const html=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let phase='idle',generation=0,phaseTimer=0,pollTimer=0,entryTimer=0,frame=0,lastRoute=normalizePath(location.pathname),entryNodes=[],coverAction=null,lockedRoot=null,rootWasInert=false;
  function releaseRoot(){if(lockedRoot)lockedRoot.inert=rootWasInert;lockedRoot=null;}
  function lockRoot(){const root=document.querySelector('.fn-native');if(!root||root===lockedRoot)return;releaseRoot();lockedRoot=root;rootWasInert=root.inert;root.inert=true;}
  const setPhase=value=>{phase=value;screen.dataset.phase=value;if(['entering','covering','covered'].includes(value))lockRoot();else releaseRoot();window.dispatchEvent(new Event('festival:motion-change'));};
  const clearTimers=()=>{clearTimeout(phaseTimer);clearTimeout(pollTimer);cancelAnimationFrame(frame);coverAction=null;};
  function clearEntry(){
    clearTimeout(entryTimer);
    entryNodes.forEach(node=>{delete node.dataset.fnEntryTarget;node.style.removeProperty('--fn-entry-delay');});
    entryNodes=[];
    delete html.dataset.fnEntry;
  }
  function markEntry(){
    clearEntry();
    if(reduced.matches)return;
    const root=document.querySelector('.fn-native');if(!root)return;
    const visible=node=>{const r=node.getBoundingClientRect();return r.height>0&&r.width>0&&r.bottom>0&&r.top<window.innerHeight;};
    const candidates=[...root.querySelectorAll('.fn-hero-art,.fn-inner-banner img,.fn-main h1,.fn-main .fn-eyebrow,.fn-main [data-fn-reveal],.fn-ticker')].filter(node=>visible(node)&&!node.closest('.fn-sr-only')&&node.dataset.fnRevealState!=='pending');
    const selected=candidates.filter(node=>!candidates.some(parent=>parent!==node&&parent.contains(node))).slice(0,6);
    for(const [index,node] of selected.entries()){
      node.dataset.fnEntryTarget=node.matches('.fn-hero-art,.fn-inner-banner img')?'art':node.matches('.fn-ticker')?'ticker':'content';
      node.style.setProperty('--fn-entry-delay',Math.min(index*40,160)+'ms');entryNodes.push(node);
    }
    for(const [index,node] of [...root.querySelectorAll('.fn-header-bar .fn-menu-toggle,.fn-header-bar .fn-logo,.fn-languages')].entries()){
      node.dataset.fnEntryTarget='chrome';node.style.setProperty('--fn-entry-delay',(100+index*35)+'ms');entryNodes.push(node);
    }
    html.dataset.fnEntry='active';
    entryTimer=setTimeout(clearEntry,PAGE_MOTION.entry);
  }
  function reset(){
    generation++;clearTimers();clearEntry();
    delete screen.dataset.kind;setPhase('idle');
  }
  function leave(stamp=generation,animate=true){
    if(stamp!==generation)return;
    clearTimers();
    if(reduced.matches){reset();return;}
    if(animate)markEntry();
    setPhase('leaving');
    phaseTimer=setTimeout(()=>{if(stamp===generation){delete screen.dataset.kind;setPhase('idle');}},PAGE_MOTION.exit+100);
  }
  function awaitRoute(target,stamp,deadline){
    if(stamp!==generation)return;
    lockRoot();
    const committed=document.querySelector('.fn-native')?.dataset.fnRoute;
    if(committed&&normalizePath(committed)===target&&normalizePath(location.pathname)===target){
      lastRoute=target;
      // Let the new layout and styles commit before revealing the destination.
      frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>leave(stamp));});
      return;
    }
    if(Date.now()>deadline){lastRoute=normalizePath(location.pathname);leave(stamp,false);return;}
    pollTimer=setTimeout(()=>awaitRoute(target,stamp,deadline),40);
  }
  function navigate(destination){
    generation++;const stamp=generation;clearTimers();clearEntry();delete html.dataset.fnLandingIntro;
    screen.dataset.kind='page';setPhase('covering');
    prepare(destination.relative);
    const completeCover=()=>{
      if(stamp!==generation||phase!=='covering')return;
      clearTimeout(phaseTimer);coverAction=null;
      setPhase('covered');
      window.dispatchEvent(new Event('festival:page-covered'));
      try{
        push(destination.relative);
        awaitRoute(destination.path,stamp,Date.now()+PAGE_MOTION.timeout);
      }catch{leave(stamp,false);}
    };
    coverAction=completeCover;
    phaseTimer=setTimeout(completeCover,PAGE_MOTION.cover+100);
  }
  screen.addEventListener('transitionend',event=>{
    if(event.target!==screen||event.propertyName!=='transform')return;
    if(phase==='covering')coverAction?.();
    else if(phase==='leaving'){clearTimeout(phaseTimer);delete screen.dataset.kind;setPhase('idle');}
  },{signal});
  function onClick(event){
    if(reduced.matches||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
    const anchor=event.target.closest?.('a[href]');
    if(!anchor||!anchor.closest('.fn-native')||anchor.hasAttribute('download')||anchor.target&&anchor.target!=='_self')return;
    const destination=motionDestination(anchor.href,location.href,paths);
    if(!destination)return;
    event.preventDefault();
    if(phase==='idle')navigate(destination);
  }
  document.addEventListener('click',onClick,{capture:true,signal});
  window.addEventListener('popstate',()=>{
    const target=normalizePath(location.pathname);
    if(reduced.matches||target===lastRoute)return;
    generation++;const stamp=generation;clearTimers();clearEntry();delete html.dataset.fnLandingIntro;
    screen.dataset.kind='page';setPhase('covered');
    window.dispatchEvent(new Event('festival:page-covered'));
    awaitRoute(target,stamp,Date.now()+PAGE_MOTION.timeout);
  },{signal});
  window.addEventListener('pageshow',event=>{if(event.persisted){reset();lastRoute=normalizePath(location.pathname);}},{signal});
  reduced.addEventListener('change',()=>{if(reduced.matches){if(phase==='covering'&&coverAction){coverAction();}reset();}},{signal});
  reset();
  return reset;
}
