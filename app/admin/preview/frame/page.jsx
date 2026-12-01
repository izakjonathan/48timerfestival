'use client';
import { useEffect, useState } from 'react';
import { NativeContent } from '../../../../lib/native-site.jsx';
import pages from '../../../../lib/pages.js';

export default function PreviewPage() {
  const [preview,setPreview] = useState(null);
  useEffect(() => {
    const embedded=new URLSearchParams(location.search).has('embedded');
    let selecting=false;
    const controller=new AbortController();
    const update=data=>{
      if(!data||!Object.hasOwn(pages,data.route)||!data.document||typeof data.document!=='object')return;
      document.documentElement.lang=data.route.startsWith('/en/')?'en':'da';
      document.body.style.margin='0';
      setPreview(prior=>({route:data.route,document:data.document,version:(prior?.version??0)+1}));
    };
    if(!embedded){
      try{update(JSON.parse(sessionStorage.getItem('festival-draft-preview')));}catch{}
    }else{
      window.addEventListener('message',event=>{
        if(event.origin!==location.origin||event.source!==window.parent)return;
        if(event.data?.type==='festival-preview:update')update(event.data);
        if(event.data?.type==='festival-preview:select-mode'){
          selecting=Boolean(event.data.enabled);
          document.documentElement.toggleAttribute('data-fn-selecting',selecting);
        }
      },{signal:controller.signal});
      document.addEventListener('click',event=>{
        if(!selecting)return;
        const target=event.target.closest?.('[data-fn-section],[data-fn-block]');
        if(!target)return;
        event.preventDefault();event.stopPropagation();
        window.parent.postMessage({type:'festival-preview:selected',section:target.dataset.fnSection,block:target.dataset.fnBlock},location.origin);
      },{capture:true,signal:controller.signal});
      window.parent.postMessage({type:'festival-preview:ready'},location.origin);
    }
    return()=>controller.abort();
  }, []);
  useEffect(()=>{window.scrollTo(0,0);},[preview?.route]);
  if(!preview)return <p style={{font:'14px system-ui',padding:20}}>Loading draft preview…</p>;
  return <><link rel="stylesheet" href="/festival-native.css"/><style>{'html[data-fn-selecting] [data-fn-section],html[data-fn-selecting] [data-fn-block]{cursor:crosshair}html[data-fn-selecting] [data-fn-section]:hover,html[data-fn-selecting] [data-fn-block]:hover{outline:2px dashed #222453;outline-offset:-3px}'}</style><NativeContent route={preview.route} document={preview.document} preview previewVersion={preview.version}/></>;
}
