'use client';
import {useEffect} from 'react';
import {mountMenu,mountScrollReveal} from './public-motion.js';
export default function PublicInteractions({route,preview=false}) {
  useEffect(()=>{
  const controller=new AbortController();
  const signal=controller.signal;
  let tickerObserver,timer,analyticsTimer;
  if(!preview&&navigator.doNotTrack!=='1'&&window.doNotTrack!=='1'&&!navigator.globalPrivacyControl){
    analyticsTimer=setTimeout(()=>{if(!document.hidden)fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:route}),keepalive:true}).catch(()=>{});},1500);
  }
  if(preview){
    document.addEventListener('submit',event=>{if(!event.target.matches('[data-fn-filters]'))event.preventDefault();},{signal,capture:true});
    document.addEventListener('click',event=>{const link=event.target.closest?.('a[href]');if(link&&!link.getAttribute('href').startsWith('#'))event.preventDefault();},{signal,capture:true});
  }

  const header = document.querySelector('[data-fn-header]');
  let themeFrame=0;
  const previousRootColor=document.documentElement.style.backgroundColor;
  const previousBodyColor=document.body.style.backgroundColor;
  const themeSections=[...document.querySelectorAll('.fn-main > section,.fn-main > .fn-ticker,.fn-footer,.fn-copyright')];
  function syncBrowserColor(){
    themeFrame=0;
    if(preview||!header)return;
    let surface=header;
    if(!['open','closing'].includes(header.dataset.fnMenuState)){
      surface=themeSections[0]??header;
      for(const section of themeSections){const rect=section.getBoundingClientRect();if(rect.top<=1&&rect.bottom>1)surface=section;}
    }
    const screen=document.querySelector('[data-fn-transition-screen]');
    const covered=screen&&(document.documentElement.dataset.fnBoot||['entering','covering','covered'].includes(screen.dataset.phase));
    const color=covered?getComputedStyle(screen).backgroundColor:surface===header&&['open','closing'].includes(header.dataset.fnMenuState)?getComputedStyle(header).getPropertyValue('--fn-yellow').trim():getComputedStyle(surface).backgroundColor;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(color&&color!=='transparent'&&color!=='rgba(0, 0, 0, 0)'){
      if(meta&&meta.content!==color)meta.content=color;
      document.documentElement.style.backgroundColor=color;
      document.body.style.backgroundColor=color;
    }
  }
  function scheduleBrowserColor(){if(!preview&&!themeFrame)themeFrame=requestAnimationFrame(syncBrowserColor);}
  if(!preview){
    addEventListener('scroll',scheduleBrowserColor,{passive:true,signal});
    addEventListener('resize',scheduleBrowserColor,{passive:true,signal});
    addEventListener('pageshow',scheduleBrowserColor,{signal});
    addEventListener('festival:motion-change',scheduleBrowserColor,{signal});
    scheduleBrowserColor();
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const disposeMenu=mountMenu({header,main:document.querySelector('.fn-main'),footer:document.querySelector('.fn-footer'),reduced,signal,onChange:scheduleBrowserColor});
  const disposeReveal=mountScrollReveal(document.querySelector('.fn-native'),{reduced,signal});

  function fallback(image) {
    if (!(image instanceof HTMLImageElement) || !image.dataset.original || image.dataset.failed) return;
    image.dataset.failed = 'true';
    image.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
    image.removeAttribute('srcset');
    image.src = matchMedia('(max-width:700px)').matches && image.dataset.mobileOriginal ? image.dataset.mobileOriginal : image.dataset.original;
  }
  document.addEventListener('error', event => fallback(event.target), {capture:true,signal});
  document.querySelectorAll('img[data-original]').forEach(image => { if (image.complete && !image.naturalWidth) fallback(image); });

  const clock = document.querySelector('[data-fn-countdown]');
  if (clock) {
    const target = Date.parse(clock.dataset.date);
    const draw = () => {
      const seconds = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const values = { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
      for (const [key,value] of Object.entries(values)) clock.querySelector('[data-unit="'+key+'"]').textContent = String(value).padStart(2,'0');
    };
    draw(); timer=setInterval(()=>{if(!document.hidden)draw();}, 1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();},{signal});
  }
  const form = document.querySelector('[data-fn-filters]');
  if (form) {
    const items = [...document.querySelectorAll('[data-fn-event]')];
    const status = document.querySelector('[data-fn-results]');
    const empty = document.querySelector('[data-fn-no-results]');
    const filter = () => {
      const values = Object.fromEntries(new FormData(form));
      const search = values.search.trim().toLocaleLowerCase();
      let count = 0;
      for (const item of items) {
        const matches = (!search || item.textContent.toLocaleLowerCase().includes(search)) &&
          (!values.day || item.dataset.day === values.day) && (!values.category || item.dataset.category === values.category) && (!values.venue || item.dataset.venue === values.venue);
        item.hidden = !matches; if (matches) count++;
      }
      status.textContent = count + ' ' + status.dataset.label; empty.hidden = count !== 0;
    };
    form.addEventListener('input', filter,{signal});
    form.addEventListener('change', filter,{signal});
    form.addEventListener('reset', () => requestAnimationFrame(filter),{signal});
    form.addEventListener('submit', event => { event.preventDefault(); filter(); },{signal});
  }
  if ('IntersectionObserver' in window) {
    const ticker=document.querySelector('.fn-ticker');
    if(ticker){
      tickerObserver=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.toggleAttribute('data-offscreen',!entry.isIntersecting)));
      tickerObserver.observe(ticker);
    }
  }
  return ()=>{
    controller.abort();
    clearTimeout(analyticsTimer);clearInterval(timer);
    tickerObserver?.disconnect();disposeReveal();disposeMenu();
    cancelAnimationFrame(themeFrame);
    if(!preview){document.documentElement.style.backgroundColor=previousRootColor;document.body.style.backgroundColor=previousBodyColor;}
  };
  },[route,preview]);
  return null;
}
