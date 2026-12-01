// One motion timeline for initial paint and client-side navigation.
export const PAGE_MOTION={intro:1100,cover:440,exit:660,return:150,entry:1150,timeout:8000};
export const INTRO_KEY='48timerfestival-intro-v1';

export function normalizePath(path){return '/'+path.split('/').filter(Boolean).join('/')+(path.split('/').filter(Boolean).length?'/':'');}
export function festivalRoute(path,paths){
  const normalized=normalizePath(path);
  return paths.includes(normalized)||/^\/(?:en\/)?program\/event\/[a-f0-9-]{36}\/$/i.test(normalized);
}
export function motionDestination(href,current,paths){
  let target,source;
  try{target=new URL(href,current);source=new URL(current);}catch{return null;}
  if(target.origin!==source.origin||!['http:','https:'].includes(target.protocol)||!festivalRoute(target.pathname,paths))return null;
  if(normalizePath(target.pathname)===normalizePath(source.pathname))return null;
  return {href:target.href,path:normalizePath(target.pathname),relative:target.pathname+target.search+target.hash,
    fullReload:normalizePath(target.pathname).startsWith('/en/')!==normalizePath(source.pathname).startsWith('/en/')};
}

export const bootScript=`(()=>{try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const h=document.documentElement;let kind='intro';try{if(sessionStorage.getItem('${INTRO_KEY}'))kind='return';sessionStorage.setItem('${INTRO_KEY}','1')}catch{}h.dataset.fnBoot=kind;h.dataset.fnBootStart=String(performance.now());setTimeout(()=>{if(h.dataset.fnBoot){delete h.dataset.fnBoot;delete h.dataset.fnBootStart;}},6000)}catch{}})()`;

export function mountPageMotion({screen,paths,push,assign,signal}) {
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
    const selected=candidates.filter(node=>!candidates.some(parent=>parent!==node&&parent.contains(node))).slice(0,8);
    for(const [index,node] of selected.entries()){
      node.dataset.fnEntryTarget=node.matches('.fn-hero-art,.fn-inner-banner img')?'art':node.matches('.fn-ticker')?'ticker':'content';
      node.style.setProperty('--fn-entry-delay',Math.min(index*65,260)+'ms');entryNodes.push(node);
    }
    for(const [index,node] of [...root.querySelectorAll('.fn-header-bar .fn-menu-toggle,.fn-header-bar .fn-logo,.fn-languages')].entries()){
      node.dataset.fnEntryTarget='chrome';node.style.setProperty('--fn-entry-delay',(300+index*65)+'ms');entryNodes.push(node);
    }
    html.dataset.fnEntry='active';
    entryTimer=setTimeout(clearEntry,PAGE_MOTION.entry);
  }
  function reset(){
    generation++;clearTimers();clearEntry();delete html.dataset.fnBoot;delete html.dataset.fnBootStart;
    delete screen.dataset.kind;setPhase('idle');
  }
  function leave(stamp=generation,animate=true){
    if(stamp!==generation)return;
    clearTimers();
    if(reduced.matches){reset();return;}
    if(animate)markEntry();
    setPhase('leaving');delete html.dataset.fnBoot;delete html.dataset.fnBootStart;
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
    generation++;const stamp=generation;clearTimers();clearEntry();
    screen.dataset.kind='page';setPhase('entering');screen.getBoundingClientRect();setPhase('covering');
    const completeCover=()=>{
      if(stamp!==generation||phase!=='covering')return;
      clearTimeout(phaseTimer);coverAction=null;
      setPhase('covered');
      window.dispatchEvent(new Event('festival:page-covered'));
      try{
        if(destination.fullReload){assign(destination.href);phaseTimer=setTimeout(()=>leave(stamp,false),PAGE_MOTION.timeout);}
        else {push(destination.relative);awaitRoute(destination.path,stamp,Date.now()+PAGE_MOTION.timeout);}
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
    generation++;const stamp=generation;clearTimers();clearEntry();
    screen.dataset.kind='page';setPhase('covered');
    window.dispatchEvent(new Event('festival:page-covered'));
    awaitRoute(target,stamp,Date.now()+PAGE_MOTION.timeout);
  },{signal});
  window.addEventListener('pageshow',event=>{if(event.persisted){reset();lastRoute=normalizePath(location.pathname);}},{signal});
  reduced.addEventListener('change',()=>{if(reduced.matches){if(phase==='covering'&&coverAction){coverAction();}reset();}},{signal});
  const boot=html.dataset.fnBoot;
  if(boot&&!reduced.matches){
    generation++;const stamp=generation;screen.dataset.kind=boot==='intro'?'intro':'page';setPhase('covered');
    const started=Number(html.dataset.fnBootStart)||performance.now();
    const minimum=boot==='intro'?Math.max(300,PAGE_MOTION.intro-(performance.now()-started)):PAGE_MOTION.return;
    const art=screen.querySelector('img');
    // Keep an artwork splash brief and bounded, even if an image or network stalls.
    const decoded=boot==='intro'&&art?.decode?art.decode().catch(()=>{}):Promise.resolve();
    Promise.all([new Promise(resolve=>{phaseTimer=setTimeout(resolve,minimum);}),Promise.race([decoded,new Promise(resolve=>setTimeout(resolve,1200))])])
      .then(()=>{if(stamp===generation)leave(stamp);});
  }else reset();
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&html.dataset.fnBoot)leave(generation);},{signal});
  return reset;
}
