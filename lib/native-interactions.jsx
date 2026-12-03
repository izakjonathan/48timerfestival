'use client';
import {useEffect} from 'react';
import {mountMenu,mountScrollReveal} from './public-motion.js';
// Use the rendered section colour (including editor overrides), not the document theme.
function menuRgb(value){
  const hex=/^#([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim());
  if(hex){
    const digits=hex[1].length===3?[...hex[1]].map(c=>c+c).join(''):hex[1];
    return [0,2,4].map(i=>parseInt(digits.slice(i,i+2),16));
  }
  const rgb=/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?\s*\)$/i.exec(value.trim());
  return rgb&&(rgb[4]===undefined||Number(rgb[4])>=.99)?rgb.slice(1,4).map(Number):null;
}
function luminance(rgb){
  const [r,g,b]=rgb.map(v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
  return .2126*r+.7152*g+.0722*b;
}
function menuContrast(a,b){
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function menuInkFor(background,{ink,yellow,pink,coral,override}){
  const bg=menuRgb(background);
  if(!bg)return override||ink;
  if(bg.join()===menuRgb(ink)?.join())return coral;
  if(bg.join()===menuRgb(coral)?.join())return ink;
  if(override)return override;
  const candidates=[ink,yellow,pink].map(color=>({color,rgb:menuRgb(color)})).filter(c=>c.rgb).map(c=>({...c,contrast:menuContrast(bg,c.rgb)}));
  // Pink is the festival's contrast accent on pale/yellow surfaces. On other
  // surfaces prefer the most legible of the brand colours, including dark blue.
  const accent=candidates.find(c=>c.color===pink);
  if(luminance(bg)>=.7&&accent?.contrast>=3)return accent.color;
  return candidates.sort((a,b)=>b.contrast-a.contrast)[0]?.color??ink;
}

function imageCoversPoint(main,x,y){
  const image=document.elementsFromPoint(x,y).find(node=>main?.contains(node));
  if(!(image instanceof HTMLImageElement)||!image.naturalWidth)return false;
  const {objectFit,objectPosition}=getComputedStyle(image);
  if(objectFit!=='contain')return true;

  // The homepage poster can leave part of its image box filled by the section colour.
  const {left,top,width,height}=image.getBoundingClientRect();
  const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
  const visibleWidth=image.naturalWidth*scale,visibleHeight=image.naturalHeight*scale;
  const [horizontal,vertical]=objectPosition.split(' ').map(value=>value.endsWith('%')?parseFloat(value)/100:.5);
  const startX=left+(width-visibleWidth)*(horizontal??.5);
  const startY=top+(height-visibleHeight)*(vertical??.5);
  return x>=startX&&x<startX+visibleWidth&&y>=startY&&y<startY+visibleHeight;
}

export default function PublicInteractions({route,preview=false,previewVersion=0}) {
  useEffect(()=>{
  const controller=new AbortController();
  const signal=controller.signal;
  let tickerObserver,clockObserver,timer,analyticsTimer,filterFrame;
  if(!preview&&navigator.doNotTrack!=='1'&&window.doNotTrack!=='1'&&!navigator.globalPrivacyControl){
    analyticsTimer=setTimeout(()=>{if(!document.hidden)fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:route}),keepalive:true}).catch(()=>{});},1500);
  }
  if(preview){
    document.addEventListener('submit',event=>{if(!event.target.matches('[data-fn-filters]'))event.preventDefault();},{signal,capture:true});
    document.addEventListener('click',event=>{const link=event.target.closest?.('a[href]');if(link&&!link.getAttribute('href').startsWith('#'))event.preventDefault();},{signal,capture:true});
  }

  const header = document.querySelector('[data-fn-header]');
  const toggle=header?.querySelector('.fn-menu-toggle');
  const main=document.querySelector('.fn-main');
  const poster=main?.querySelector('.fn-home-poster');
  let themeFrame=0;
  let lastMenuInk='',lastThemeColor='';
  const previousRootColor=document.documentElement.style.backgroundColor;
  const previousBodyColor=document.body.style.backgroundColor;
  const themeSections=[...document.querySelectorAll('.fn-main > section,.fn-main > .fn-ticker,.fn-footer,.fn-copyright')];
  const menuPlane=header?.querySelector('.fn-menu-surface');
  const screen=document.querySelector('[data-fn-transition-screen]');
  const ticker=document.querySelector('.fn-ticker');
  const menuTheme=header?getComputedStyle(header):null;
  const menuColors={
    ink:menuTheme?.getPropertyValue('--fn-ink').trim()||'#222453',
    yellow:menuTheme?.getPropertyValue('--fn-yellow').trim()||'#fff642',
    pink:menuTheme?.getPropertyValue('--fn-menu-accent').trim()||'#f43372',
    coral:menuTheme?.getPropertyValue('--fn-coral').trim()||'#ff533d',
    override:toggle?.style.getPropertyValue('--fn-menu-override').trim(),
  };
  const colorCache=new Map();
  function surfaceColor(node){
    if(!node)return '';
    if(!colorCache.has(node))colorCache.set(node,getComputedStyle(node).backgroundColor);
    return colorCache.get(node);
  }
  function syncBrowserColor(){
    themeFrame=0;
    if(!header)return;
    const state=header.dataset.fnMenuState,menuOpen=state==='open',menuVisible=menuOpen||state==='closing';
    const moving=screen&&screen.dataset.phase&&screen.dataset.phase!=='idle';
    const covered=screen&&['entering','covering','covered'].includes(screen.dataset.phase);
    ticker?.toggleAttribute('data-paused',Boolean(menuVisible||moving||document.hidden));
    // The icon's physical centre stays fixed while its entrance animation runs.
    const {left=0,width=0}=toggle?.getBoundingClientRect()??{};
    const x=left+width/2,y=header.clientHeight/2;
    let surface=themeSections[0]??header,menuSurface=surface;
    if(!menuOpen)for(const section of themeSections){
      const rect=section.getBoundingClientRect();
      if(rect.top<=1&&rect.bottom>1)surface=section;
      if(rect.top<=y&&rect.bottom>y&&rect.left<=x&&rect.right>x)menuSurface=section;
    }
    const menuColor=surfaceColor(menuPlane)||menuColors.yellow;
    if(toggle){
      const bg=menuOpen?menuColor:surfaceColor(menuSurface);
      let nextInk=menuInkFor(bg,menuColors);
      if(!menuOpen){
        if(menuSurface===poster)nextInk=menuColors.ink;
        else if(imageCoversPoint(main,x,y))nextInk=menuColors.coral;
      }
      if(nextInk!==lastMenuInk){toggle.style.setProperty('--fn-menu-ink',nextInk);lastMenuInk=nextInk;}
    }
    if(preview)return;
    const color=covered?surfaceColor(screen):menuVisible?menuColor:surfaceColor(surface);
    if(color&&color!==lastThemeColor&&color!=='transparent'&&color!=='rgba(0, 0, 0, 0)'){
      lastThemeColor=color;
      const meta=document.querySelector('meta[name="theme-color"]');
      if(meta&&meta.content!==color)meta.content=color;
      document.documentElement.style.backgroundColor=color;
      document.body.style.backgroundColor=color;
    }
  }
  function scheduleBrowserColor(){if(!themeFrame)themeFrame=requestAnimationFrame(syncBrowserColor);}
  addEventListener('scroll',scheduleBrowserColor,{passive:true,signal});
  addEventListener('resize',()=>{colorCache.clear();scheduleBrowserColor();},{passive:true,signal});
  addEventListener('pageshow',scheduleBrowserColor,{signal});
  addEventListener('load',scheduleBrowserColor,{signal});
  main?.addEventListener('load',scheduleBrowserColor,{capture:true,signal});
  addEventListener('festival:motion-change',scheduleBrowserColor,{signal});
  document.addEventListener('visibilitychange',scheduleBrowserColor,{signal});
  scheduleBrowserColor();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const disposeMenu=mountMenu({header,main,footer:document.querySelector('.fn-footer'),reduced,signal,onChange:scheduleBrowserColor});
  const disposeReveal=preview?()=>{}:mountScrollReveal(document.querySelector('.fn-native'),{reduced,signal});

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
      for (const [key,value] of Object.entries(values)){const node=clock.querySelector('[data-unit="'+key+'"]'),next=String(value).padStart(2,'0');if(node&&node.textContent!==next)node.textContent=next;}
    };
    let onScreen=true;
    function updateClock(){clearInterval(timer);if(onScreen&&!document.hidden&&!['open','closing'].includes(header?.dataset.fnMenuState)&&(!screen?.dataset.phase||screen.dataset.phase==='idle')){draw();timer=setInterval(draw,1000);}}
    draw();
    if('IntersectionObserver' in window){clockObserver=new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;updateClock();});clockObserver.observe(clock);}else updateClock();
    document.addEventListener('visibilitychange',updateClock,{signal});
    window.addEventListener('festival:menu-change',updateClock,{signal});
    window.addEventListener('festival:motion-change',updateClock,{signal});
  }
  const form = document.querySelector('[data-fn-filters]');
  if (form) {
    const items = [...document.querySelectorAll('[data-fn-event]')];
    const searchableText = items.map(item => item.textContent.toLocaleLowerCase());
    const status = document.querySelector('[data-fn-results]');
    const empty = document.querySelector('[data-fn-no-results]');
    const filter = () => {
      const values = Object.fromEntries(new FormData(form));
      const search = values.search.trim().toLocaleLowerCase();
      let count = 0;
      for (const [index, item] of items.entries()) {
        const matches = (!search || searchableText[index].includes(search)) &&
          (!values.day || item.dataset.day === values.day) && (!values.category || item.dataset.category === values.category) && (!values.venue || item.dataset.venue === values.venue);
        item.hidden = !matches; if (matches) count++;
      }
      status.textContent = count + ' ' + status.dataset.label; empty.hidden = count !== 0;
    };
    form.addEventListener('input', filter,{signal});
    form.addEventListener('change', filter,{signal});
    form.addEventListener('reset', () => {
      cancelAnimationFrame(filterFrame);
      filterFrame = requestAnimationFrame(filter);
    },{signal});
    form.addEventListener('submit', event => { event.preventDefault(); filter(); },{signal});
  }
  if ('IntersectionObserver' in window) {
    if(ticker){
      tickerObserver=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.toggleAttribute('data-offscreen',!entry.isIntersecting)));
      tickerObserver.observe(ticker);
    }
  }
  return ()=>{
    controller.abort();
    clearTimeout(analyticsTimer);clearInterval(timer);
    tickerObserver?.disconnect();clockObserver?.disconnect();disposeReveal();disposeMenu();
    cancelAnimationFrame(themeFrame);cancelAnimationFrame(filterFrame);
    toggle?.style.removeProperty('--fn-menu-ink');
    if(!preview){document.documentElement.style.backgroundColor=previousRootColor;document.body.style.backgroundColor=previousBodyColor;}
  };
  },[route,preview,previewVersion]);
  return null;
}
