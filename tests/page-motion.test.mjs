import test from 'node:test';
import assert from 'node:assert/strict';
import {motionDestination,normalizePath,festivalRoute,PAGE_MOTION,bootScript,INTRO_KEY} from '../lib/page-motion.js';
const origin='https://festival.example';
const paths=['/','/en/','/program/','/en/program/','/galleri/','/en/galleri/'];

test('same-language routes use Next navigation; other language uses a document reload',()=>{
  assert.deepEqual(motionDestination('/program/',origin+'/',paths),{href:origin+'/program/',path:'/program/',relative:'/program/',fullReload:false});
  assert.equal(motionDestination('/en/program/',origin+'/program/',paths).fullReload,true);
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
test('boot uses session storage, and motion timing is bounded',()=>{
  assert.ok(bootScript.includes(INTRO_KEY));assert.ok(bootScript.includes('prefers-reduced-motion'));
  assert.ok(PAGE_MOTION.intro>PAGE_MOTION.exit);assert.ok(PAGE_MOTION.timeout<=8000);
});

test('first document session has artwork intro, reload uses a short curtain, reduced motion skips both',async()=>{
  const {runInNewContext}=await import('node:vm');
  const storage=new Map(),sessionStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
  const document={documentElement:{dataset:{}}},base={sessionStorage,document,performance:{now:()=>10},setTimeout:()=>0,matchMedia:()=>({matches:false})};
  runInNewContext(bootScript,base);assert.equal(document.documentElement.dataset.fnBoot,'intro');
  document.documentElement.dataset={};runInNewContext(bootScript,base);assert.equal(document.documentElement.dataset.fnBoot,'return');
  document.documentElement.dataset={};runInNewContext(bootScript,{...base,matchMedia:()=>({matches:true})});assert.equal(document.documentElement.dataset.fnBoot,undefined);
});

test('route curtain waits for cover then committed destination, restores interaction on exit',async()=>{
  const {mountPageMotion}=await import('../lib/page-motion.js');
  const original=Object.fromEntries(['window','document','location','matchMedia','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
  class Mock extends EventTarget{constructor(){super();this.dataset={};this.inert=false;this.style={setProperty(){},removeProperty(){}};}querySelectorAll(){return [];}querySelector(){return null;}getBoundingClientRect(){return {width:100,height:100,top:0,bottom:100};}}
  const html=new Mock(),screen=new Mock(),root=new Mock(),doc=new EventTarget(),win=new EventTarget(),reduced=new EventTarget();
  root.dataset.fnRoute='/';doc.documentElement=html;doc.querySelector=selector=>selector==='.fn-native'?root:null;
  win.innerHeight=800;reduced.matches=false;
  const location={href:origin+'/',pathname:'/'},ac=new AbortController();let covered=false,pushed=false;
  Object.assign(globalThis,{window:win,document:doc,location,matchMedia:()=>reduced,requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout});
  win.addEventListener('festival:page-covered',()=>covered=true);
  const dispose=mountPageMotion({screen,paths,push:href=>{assert.equal(covered,true);pushed=true;location.pathname=href;location.href=origin+href;root.dataset.fnRoute=href;},assign:()=>{},signal:ac.signal});
  try{
    const anchor={href:origin+'/program/',target:'',closest:()=>root,hasAttribute:()=>false};
    const click=new Event('click',{cancelable:true});
    Object.defineProperties(click,{button:{value:0},target:{value:{closest:()=>anchor}}});
    doc.dispatchEvent(click);
    assert.equal(click.defaultPrevented,true);assert.equal(screen.dataset.phase,'covering');assert.equal(root.inert,true);assert.equal(pushed,false);
    const end=new Event('transitionend');Object.defineProperty(end,'propertyName',{value:'transform'});
    screen.dispatchEvent(end);assert.equal(pushed,true);
    await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(screen.dataset.phase,'leaving');assert.equal(root.inert,false);
    const exit=new Event('transitionend');Object.defineProperty(exit,'propertyName',{value:'transform'});screen.dispatchEvent(exit);
    assert.equal(screen.dataset.phase,'idle');
  }finally{ac.abort();dispose();Object.assign(globalThis,original);}
});
