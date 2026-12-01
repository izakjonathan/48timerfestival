import test from 'node:test';
import assert from 'node:assert/strict';
import {mountScrollReveal,mountMenu,MENU_TIMING,REVEAL_STAGGER_MS} from '../lib/public-motion.js';

class Element extends EventTarget {
  constructor(rect={top:1000,bottom:1200,height:200},group){
    super();this.rect=rect;this.group=group;this.dataset={};this.attributes={};this.hidden=false;this.inert=false;
    this.style={setProperty:(name,value)=>this.style[name]=value,removeProperty:name=>{delete this.style[name];}};
  }
  getBoundingClientRect(){return this.rect;}
  closest(selector){if(selector==='[data-fn-stagger]')return this.group;if(selector==='[data-fn-reveal-state]')return this.dataset.fnRevealState?this:null;return null;}
  removeAttribute(name){if(name==='data-fn-reveal-state')delete this.dataset.fnRevealState;else delete this.attributes[name];}
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name];}
  focus(){globalThis.document.activeElement=this;}
}
const setup=()=>{
  const window=new EventTarget();window.innerHeight=800;window.scrollY=321;window.scrollX=0;window.scrollTo=(x,y)=>{window.scrollX=x;window.scrollY=y;};
  const document=new EventTarget();document.body=new Element();document.documentElement=new Element();
  const reduced=new EventTarget();reduced.matches=false;
  const controller=new AbortController();
  Object.assign(globalThis,{window,document,location:{pathname:'/'},IntersectionObserver:class{
    constructor(callback,options){this.callback=callback;this.options=options;this.nodes=new Set();window.observer=this;}
    observe(node){this.nodes.add(node);}unobserve(node){this.nodes.delete(node);}disconnect(){this.nodes.clear();}
  }});
  window.IntersectionObserver=globalThis.IntersectionObserver;
  return {window,document,reduced,controller,signal:controller.signal};
};

test('reveal only below fold, stagger groups, settle passed targets and respect reduced motion',()=>{
  const {window,reduced,signal,controller}=setup();
  const group=new Element(),visible=new Element({top:100,bottom:300,height:200}),first=new Element(undefined,group),second=new Element(undefined,group),third=new Element(undefined,group);
  const root=new Element();root.querySelectorAll=()=>[visible,first,second,third];
  const dispose=mountScrollReveal(root,{signal,reduced});
  assert.equal(visible.dataset.fnRevealState,undefined);
  assert.equal(first.dataset.fnRevealState,'pending');
  assert.equal(second.style['--fn-reveal-delay'],REVEAL_STAGGER_MS+'ms');
  assert.equal(third.style['--fn-reveal-delay'],(2*REVEAL_STAGGER_MS)+'ms');
  assert.equal(window.observer.options.threshold,0);
  window.observer.callback([{target:first,isIntersecting:true,boundingClientRect:first.rect}]);
  assert.equal(first.dataset.fnRevealState,'shown');
  window.observer.callback([{target:second,isIntersecting:false,boundingClientRect:{bottom:-2}}]);
  assert.equal(second.dataset.fnRevealState,undefined);
  reduced.matches=true;reduced.dispatchEvent(new Event('change'));
  assert.equal(first.dataset.fnRevealState,undefined);assert.equal(third.dataset.fnRevealState,undefined);
  controller.abort();dispose();
});
test('menu opens, locks, reverses close safely, restores scroll and resets on cleanup',()=>{
  const {window,document,reduced,signal,controller}=setup();
  const header=new Element(),toggle=new Element(),menu=new Element(),surface=new Element(),main=new Element(),footer=new Element(),link=new Element();
  toggle.dataset.openLabel='Open';toggle.dataset.closeLabel='Close';menu.inert=true;
  header.querySelector=selector=>selector==='.fn-menu-toggle'?toggle:selector==='.fn-menu-surface'?surface:menu;
  header.querySelectorAll=()=>[];menu.querySelector=()=>link;menu.querySelectorAll=()=>[link];
  document.documentElement.clientWidth=1200;
  menu.getBoundingClientRect=()=>{throw Error('Menu should not force layout on open');};
  const dispose=mountMenu({header,main,footer,reduced,signal});
  document.activeElement=toggle;
  const click=()=>{const event=new Event('click');Object.defineProperty(event,'detail',{value:0});toggle.dispatchEvent(event);};
  click();assert.equal(header.dataset.fnMenuState,'open');assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.equal(menu.getAttribute('aria-hidden'),'false');assert.equal(main.inert,true);assert.equal(document.body.style.top,'-321px');assert.equal(document.body.style.width,'1200px');assert.equal(document.activeElement,toggle);
  click();assert.equal(header.dataset.fnMenuState,'closing');assert.equal(menu.inert,true);assert.equal(menu.getAttribute('aria-hidden'),'true');assert.equal(document.activeElement,toggle);
  click();assert.equal(header.dataset.fnMenuState,'open');assert.equal(main.inert,true);
  click();const end=new Event('transitionend');Object.defineProperty(end,'propertyName',{value:'transform'});surface.dispatchEvent(end);
  assert.equal(header.dataset.fnMenuState,'closed');assert.equal(menu.getAttribute('aria-hidden'),'true');assert.equal(main.inert,false);assert.equal(window.scrollY,321);
  click();controller.abort();dispose();assert.equal(menu.getAttribute('aria-hidden'),'true');assert.equal(toggle.getAttribute('aria-expanded'),'false');assert.equal(main.inert,false);
  assert.ok(MENU_TIMING.open>MENU_TIMING.close);
});
test('reduced motion closes immediately without waiting for transition',()=>{
  const {document,reduced,signal,controller}=setup();reduced.matches=true;
  const header=new Element(),toggle=new Element(),menu=new Element(),surface=new Element(),main=new Element(),footer=new Element();
  toggle.dataset.openLabel='Open';toggle.dataset.closeLabel='Close';header.querySelector=selector=>selector==='.fn-menu-toggle'?toggle:selector==='.fn-menu-surface'?surface:menu;menu.querySelector=()=>null;
  const dispose=mountMenu({header,main,footer,reduced,signal});
  toggle.dispatchEvent(new Event('click'));assert.equal(main.inert,true);
  toggle.dispatchEvent(new Event('click'));assert.equal(menu.getAttribute('aria-hidden'),'true');assert.equal(main.inert,false);assert.notEqual(document.body.style.position,'fixed');
  controller.abort();dispose();
});
