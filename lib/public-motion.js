// Public motion controllers. No framework-specific animation dependency.
export const REVEAL_STAGGER_MS=35;
export const MENU_TIMING={open:460,close:390};

export function mountScrollReveal(root,{signal,reduced}){
  if(!root||!('IntersectionObserver' in window))return ()=>{};
  const targets=Array.from(root.querySelectorAll('[data-fn-reveal]')).filter(node=>!node.parentElement?.closest('[data-fn-reveal]'));
  const groups=new Map(),settleTimers=new Map();
  let observer;
  const clear=node=>{
    clearTimeout(settleTimers.get(node));settleTimers.delete(node);
    node.removeAttribute('data-fn-reveal-state');
    node.style.removeProperty('--fn-reveal-delay');
  };
  const show=(node,instant=false)=>{
    observer?.unobserve(node);
    if(node.dataset.fnRevealState!=='pending')return;
    if(instant)clear(node);
    else {node.dataset.fnRevealState='shown';settleTimers.set(node,setTimeout(()=>clear(node),800));}
  };
  function disable(){
    observer?.disconnect(); observer=undefined;
    targets.forEach(clear);
  }
  function arm(){
    if(reduced.matches||observer)return;
    const viewport=window.innerHeight;
    // Keep initial viewport, back/forward-restored content and above-fold text fully visible.
    // Read geometry in one pass before changing any styles.
    const queued=targets.map(node=>({node,rect:node.getBoundingClientRect()}))
      .filter(({rect,node})=>rect.height>0&&rect.top>=viewport+Math.min(50,viewport*.06)&&!node.dataset.fnRevealState&&!node.dataset.fnEntryTarget);
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting)show(entry.target);
        // A fast jump past an element must not leave it invisible on the return scroll.
        else if(entry.boundingClientRect.bottom<0)show(entry.target,true);
      }
    },{threshold:0,rootMargin:'0px 0px 8% 0px'});
    for(const {node} of queued){
      const group=node.closest('[data-fn-stagger]');
      if(group){
        const index=groups.get(group)??0;
        groups.set(group,index+1);
        node.style.setProperty('--fn-reveal-delay',((index%3)*REVEAL_STAGGER_MS)+'ms');
      }
      node.dataset.fnRevealState='pending';
      observer.observe(node);
    }
  }
  if(!reduced.matches)arm();
  const onMotionChange=()=>{if(reduced.matches)disable();};
  reduced.addEventListener('change',onMotionChange,{signal});
  root.addEventListener('focusin',event=>{
    const node=event.target.closest?.('[data-fn-reveal-state]');
    if(node){observer?.unobserve(node);clear(node);}
  },{signal});
  root.addEventListener('transitionend',event=>{if(event.propertyName==='opacity'&&event.target.dataset?.fnRevealState==='shown')clear(event.target);},{signal});
  // Printing and navigating from a restored page must never conceal content.
  window.addEventListener('beforeprint',disable,{signal});
  window.addEventListener('pageshow',event=>{if(event.persisted)disable();},{signal});
  return disable;
}

export function mountMenu({header,main,footer,reduced,signal,onChange=()=>{}}){
  const toggle=header?.querySelector('.fn-menu-toggle');
  const menu=header?.querySelector('.fn-mobile-nav');
  const surface=header?.querySelector('.fn-menu-surface');
  if(!header||!toggle||!menu||!surface)return ()=>{};
  let phase='closed', timer=0, navigationTimer=0, generation=0, scrollState;
  const wasInert={main:main?.inert??false,footer:footer?.inert??false};
  const setPhase=value=>{phase=value;header.dataset.fnMenuState=value;menu.dataset.fnMenuState=value;onChange();window.dispatchEvent(new Event('festival:menu-change'));};
  const expanded=value=>{
    toggle.setAttribute('aria-expanded',String(value));
    toggle.setAttribute('aria-label',value?toggle.dataset.closeLabel:toggle.dataset.openLabel);
  };
  function lock(){
    if(scrollState)return;
    const body=document.body,html=document.documentElement;
    const properties=['position','top','left','right','width','overflow'];
    const width=html.clientWidth;
    scrollState={y:window.scrollY,x:window.scrollX,path:location.pathname,body:Object.fromEntries(properties.map(key=>[key,body.style[key]])),htmlOverflow:html.style.overflow};
    Object.assign(body.style,{position:'fixed',top:-scrollState.y+'px',left:'0',right:'auto',width:width?width+'px':'100%',overflow:'hidden'});
    html.style.overflow='hidden';
    if(main)main.inert=true;if(footer)footer.inert=true;
  }
  function unlock(restoreScroll=true,releaseInert=true){
    if(releaseInert){if(main)main.inert=wasInert.main;if(footer)footer.inert=wasInert.footer;}
    if(!scrollState)return;
    const saved=scrollState;scrollState=undefined;
    Object.assign(document.body.style,saved.body);
    document.documentElement.style.overflow=saved.htmlOverflow;
    if(restoreScroll&&location.pathname===saved.path)window.scrollTo(saved.x,saved.y);
  }
  const cancel=()=>{clearTimeout(timer);clearTimeout(navigationTimer);generation++;};
  function finish(closeGeneration,restoreScroll=true){
    if(closeGeneration!==generation||phase!=='closing')return;
    cancel();menu.inert=true;menu.setAttribute('aria-hidden','true');setPhase('closed');unlock(restoreScroll);
  }
  function open(){
    cancel();lock();expanded(true);
    menu.inert=false;menu.setAttribute('aria-hidden','false');setPhase('open');
    // Keep focus on the activating control; don't force a scroll to an animating link.
  }
  function close({immediate=false,restoreFocus=true,restoreScroll=true}={}){
    if(phase==='closed')return;
    cancel();expanded(false);
    if(restoreFocus&&document.activeElement!==toggle)toggle.focus({preventScroll:true});
    menu.inert=true;menu.setAttribute('aria-hidden','true');setPhase('closing');
    const stamp=generation;
    if(immediate||reduced.matches){finish(stamp,restoreScroll);return;}
    timer=setTimeout(()=>finish(stamp,restoreScroll),MENU_TIMING.close+100);
  }
  toggle.addEventListener('click',event=>phase==='open'?close({restoreFocus:event.detail===0||Boolean(menu.contains?.(document.activeElement))}):open(),{signal});
  surface.addEventListener('transitionend',event=>{
    if(event.target===surface&&event.propertyName==='transform'&&phase==='closing')finish(generation);
  },{signal});
  document.addEventListener('keydown',event=>{
    if(phase!=='open')return;
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(event.key==='Tab'){
      const targets=[toggle,...header.querySelectorAll('.fn-languages a,.fn-logo'),...menu.querySelectorAll('a[href]')];
      const first=targets[0],last=targets.at(-1),active=document.activeElement;
      if(event.shiftKey&&active===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&active===last){event.preventDefault();first.focus();}
    }
  },{signal});
  // Keep the curtain in place while Next.js resolves a route, rather than flashing the old page.
  // Release the fixed-body lock so Next's scroll restoration can work normally.
  header.addEventListener('click',event=>{
    if(phase!=='open'||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0)return;
    const anchor=event.target.closest?.('a[href]');
    if(!anchor||!header.contains(anchor))return;
    if(anchor.target==='_blank'||anchor.hasAttribute('download'))return;
    const url=new URL(anchor.href,location.href);
    const samePath=url.pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,'');
    if(url.origin===location.origin&&samePath&&url.search===location.search&&!url.hash){
      event.preventDefault();close();return;
    }
    if(!['http:','https:'].includes(url.protocol)){close();return;}
    if(url.origin===location.origin&&samePath){unlock(true,false);close({immediate:true,restoreScroll:false});return;}
    unlock(true,false);
    // A cancelled or failed navigation should not strand the user in an inert page.
    clearTimeout(navigationTimer);navigationTimer=setTimeout(()=>close(),5000);
  },{signal});
  reduced.addEventListener('change',()=>{if(reduced.matches&&phase==='closing')finish(generation);},{signal});
  window.addEventListener('pageshow',event=>{if(event.persisted)close({immediate:true,restoreFocus:false});},{signal});
  window.addEventListener('festival:page-covered',()=>close({immediate:true,restoreFocus:false}),{signal});
  menu.inert=true;menu.setAttribute('aria-hidden','true');setPhase('closed');
  return ()=>{
    cancel();expanded(false);menu.inert=true;menu.setAttribute('aria-hidden','true');setPhase('closed');unlock(location.pathname===scrollState?.path);
    delete header.dataset.fnMenuState;delete menu.dataset.fnMenuState;
  };
}
