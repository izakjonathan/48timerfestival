import test from 'node:test';
import assert from 'node:assert/strict';
import {motionDestination,normalizePath,festivalRoute,PAGE_MOTION,bootScript,LANDING_INTRO} from '../lib/page-motion.js';
const origin='https://festival.example';
const paths=['/','/en/','/program/','/en/program/','/galleri/','/en/galleri/'];

test('the page curtain intercepts only same-language routes',()=>{
  assert.deepEqual(motionDestination('/program/',origin+'/',paths),{path:'/program/',relative:'/program/'});
  assert.equal(motionDestination('/en/program/',origin+'/program/',paths),null);
  assert.equal(motionDestination('/program/',origin+'/en/program/',paths),null);
  assert.equal(motionDestination('/en/',origin+'/',paths),null);
  assert.equal(motionDestination('/',origin+'/en',paths),null);
  assert.equal(motionDestination('/galleri/?year=2027#photos',origin+'/',paths).relative,'/galleri/?year=2027#photos');
  assert.equal(motionDestination('/program',origin+'/program/',paths),null);
  assert.equal(motionDestination('#main-content',origin+'/',paths),null);
  assert.equal(motionDestination('/admin',origin+'/',paths),null);
  assert.equal(motionDestination('/media/abc.webp',origin+'/',paths),null);
  assert.equal(motionDestination('https://outside.example/program/',origin+'/',paths),null);
  assert.equal(motionDestination('mailto:hello@example.com',origin+'/',paths),null);
  assert.equal(normalizePath('/en'),'/en/');
  assert.ok(festivalRoute('/en/program/event/00000000-0000-0000-0000-000000000001/',paths));
});
test('landing entrance has no initial curtain and bounded timing',()=>{
 assert.ok(bootScript.includes('prefers-reduced-motion'));
 assert.ok(!bootScript.includes('fnBoot'));
 assert.ok(LANDING_INTRO.maxWait<=1500);
 assert.ok(LANDING_INTRO.duration<=1700);
 assert.ok(PAGE_MOTION.timeout<=8000);
});

test('landing waits for actual poster, starts once, reveals without a curtain and cleans up',async()=>{
 const {runInNewContext}=await import('node:vm');
 const make=(path='/',reduce=false,referrer='')=>{
   const html={dataset:{}},doc=new EventTarget(),win=new EventTarget(),reduced=new EventTarget();
   const poster={complete:false,naturalWidth:0,matches:selector=>selector==='.fn-home-poster img'};
   doc.referrer=referrer;doc.documentElement=html;doc.querySelector=selector=>selector==='.fn-home-poster img'?poster:null;
   win.scrollY=0;reduced.matches=reduce;
   let id=0;const timers=new Map();
   runInNewContext(bootScript,{document:doc,window:win,location:{pathname:path,origin},URL,matchMedia:()=>reduced,setTimeout:(fn,time)=>{timers.set(++id,{fn,time});return id;},clearTimeout:id=>timers.delete(id)});
   const firePoster=()=>{const event=new Event('load');Object.defineProperty(event,'target',{value:poster});doc.dispatchEvent(event);};
   return {html,doc,win,reduced,poster,timers,firePoster};
 };
 for(const path of ['/','/en/']){
   const state=make(path);
   assert.equal(state.html.dataset.fnLandingIntro,'waiting');
   assert.equal(state.html.dataset.fnBoot,undefined);
   state.firePoster();assert.equal(state.html.dataset.fnLandingIntro,'active');
   state.firePoster();assert.equal(state.html.dataset.fnLandingIntro,'active');
   [...state.timers.values()].find(t=>t.time===LANDING_INTRO.duration).fn();
   assert.equal(state.html.dataset.fnLandingIntro,undefined);
 }
 const decoding=make('/');let resolveDecode;decoding.poster.decode=()=>new Promise(resolve=>{resolveDecode=resolve;});decoding.firePoster();assert.equal(decoding.html.dataset.fnLandingIntro,'waiting');resolveDecode();await Promise.resolve();assert.equal(decoding.html.dataset.fnLandingIntro,'active');
 const slow=make('/en');[...slow.timers.values()].find(t=>t.time===LANDING_INTRO.maxWait).fn();
 assert.equal(slow.html.dataset.fnLandingIntro,undefined); // Don't animate an empty poster on a slow connection.
 const active=make();active.firePoster();active.win.scrollY=200;active.win.dispatchEvent(new Event('scroll'));assert.equal(active.html.dataset.fnLandingIntro,'active');
 const scrolling=make('/en');scrolling.win.scrollY=200;scrolling.win.dispatchEvent(new Event('scroll'));assert.equal(scrolling.html.dataset.fnLandingIntro,undefined);
 const restored=make();const pageShow=new Event('pageshow');Object.defineProperty(pageShow,'persisted',{value:true});restored.win.dispatchEvent(pageShow);assert.equal(restored.html.dataset.fnLandingIntro,undefined);
 assert.equal(make('/en/program/').html.dataset.fnLandingIntro,undefined);
 assert.equal(make('/',true).html.dataset.fnLandingIntro,undefined);
 assert.equal(make('/en/',false,origin+'/').html.dataset.fnLandingIntro,undefined);
 assert.equal(make('/',false,origin+'/en').html.dataset.fnLandingIntro,undefined);
 assert.equal(make('/en/',false,origin+'/en/galleri/').html.dataset.fnLandingIntro,'waiting');
 assert.equal(make('/en/',false,'https://outside.example/').html.dataset.fnLandingIntro,'waiting');
});

test('route curtain waits for cover then committed destination, restores interaction on exit',async()=>{
  const {mountPageMotion}=await import('../lib/page-motion.js');
  const original=Object.fromEntries(['window','document','location','matchMedia','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
  class Mock extends EventTarget{constructor(){super();this.dataset={};this.inert=false;this.style={setProperty(){},removeProperty(){}};}querySelectorAll(){return [];}querySelector(){return null;}getBoundingClientRect(){return {width:100,height:100,top:0,bottom:100};}}
  const html=new Mock(),screen=new Mock(),root=new Mock(),doc=new EventTarget(),win=new EventTarget(),reduced=new EventTarget();
  root.dataset.fnRoute='/';doc.documentElement=html;doc.querySelector=selector=>selector==='.fn-native'?root:null;
  win.innerHeight=800;reduced.matches=false;
  const location={href:origin+'/',pathname:'/'},ac=new AbortController();let covered=false,pushed=false,preparedHref;
  Object.assign(globalThis,{window:win,document:doc,location,matchMedia:()=>reduced,requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout});
  win.addEventListener('festival:page-covered',()=>covered=true);
  const dispose=mountPageMotion({screen,paths,prepare:href=>{assert.equal(covered,false);preparedHref=href;},push:href=>{assert.equal(covered,true);pushed=true;location.pathname=href;location.href=origin+href;root.dataset.fnRoute=href;},signal:ac.signal});
  try{
    const anchor={href:origin+'/program/',target:'',closest:()=>root,hasAttribute:()=>false};
    const click=new Event('click',{cancelable:true});
    Object.defineProperties(click,{button:{value:0},target:{value:{closest:()=>anchor}}});
    doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented,true);assert.equal(screen.dataset.phase,'covering');assert.equal(root.inert,true);assert.equal(pushed,false);
    assert.equal(preparedHref,'/program/');
    const end=new Event('transitionend');Object.defineProperty(end,'propertyName',{value:'transform'});
    screen.dispatchEvent(end);assert.equal(pushed,true);
    const deadline = Date.now() + 1000;
    while (screen.dataset.phase === 'covered' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(screen.dataset.phase,'leaving');assert.equal(root.inert,false);
    const exit=new Event('transitionend');Object.defineProperty(exit,'propertyName',{value:'transform'});screen.dispatchEvent(exit);
    assert.equal(screen.dataset.phase,'idle');
  }finally{ac.abort();dispose();Object.assign(globalThis,original);}
});
