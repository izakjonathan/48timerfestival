import { NativeContent } from './native-site.jsx';
import { publicDocument } from './public-page-cache.js';
import {registrationConfig} from './registration.js';
import {websiteSchema} from './seo.js';

export default async function NativePage({ route }) {
  return <>
    {(route==='/'||route==='/en/')&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(websiteSchema()).replace(/</g,'\\u003c')}}/>}
    <NativeContent route={route} document={await publicDocument()} registrationEnabled={Boolean(registrationConfig())}/>
  </>;
}
