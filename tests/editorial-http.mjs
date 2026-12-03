// Run only against a local isolated Next.js server. Never use production.
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import sharp from 'sharp';
import {newBlock} from '../lib/editorial.js';
const base='http://127.0.0.1:'+ (process.env.TEST_PORT||4328);
const editorHeaders = process.env.FESTIVAL_EDITOR_PASSWORD
  ? { authorization: 'Basic ' + Buffer.from('editor:' + process.env.FESTIVAL_EDITOR_PASSWORD).toString('base64') }
  : {};
const req=async(path,body,form=false)=>{
 const headers = path.startsWith('/api/editor') || (path === '/api/analytics' && !body) ? editorHeaders : {};
 const r=await fetch(base+path,body?{method:'POST',headers:{...headers,origin:base,'content-type':form?'application/x-www-form-urlencoded':'application/json'},body:form?new URLSearchParams(body):JSON.stringify(body)}:{headers});
 return [r,(r.headers.get('content-type')??'').includes('application/json')?await r.json():await r.text()];
};
if (process.env.FESTIVAL_EDITOR_PASSWORD) {
  for (const path of ['/admin', '/admin/preview', '/admin/canvas', '/admin/preview/frame', '/api/editor', '/api/analytics']) {
    const challenge = await fetch(base + path);
    assert.equal(challenge.status, 401, path);
    assert.match(challenge.headers.get('www-authenticate'), /^Basic /);
  }
  assert.equal((await fetch(base + '/admin', { headers: editorHeaders })).status, 200);
}
const homeRoutes = ['/', '/en/'];
const homeThemes = {};
const canonicalOrigin = new URL(process.env.FESTIVAL_SITE_URL || 'https://www.48timerfestival.dk').origin;
for (const path of homeRoutes) {
  const [, html] = await req(path);
  const $ = load(html);
  homeThemes[path] = $('meta[name=theme-color]').attr('content');
  assert.equal($('link[href^="/festival-fonts/"]').length > 0, true);
  assert.equal($('link[href*="fonts.googleapis.com"]').length, 0);
  assert.equal(new URL($('link[rel=canonical]').attr('href')).origin, canonicalOrigin);
  assert.match($('title').text(), /48TIMER Festival \d{4}/);
  const website = JSON.parse($('script[type="application/ld+json"]').text());
  assert.equal(website['@type'], 'WebSite');
  assert.equal(website.url, canonicalOrigin + '/');
}
for (const path of ['/en', '/program', '/en/program']) {
  const response = await fetch(base + path + '?from=search', { redirect: 'manual' });
  assert.equal(response.status, 308, path);
  const destination = new URL(response.headers.get('location'), base);
  assert.equal(destination.pathname + destination.search, path + '/?from=search');
}
const fontStyles = await fetch(base + '/festival-fonts/fjalla-one/index.css');
assert.equal(fontStyles.status, 200);
const fontPath = /url\(\.\/(files\/[^)]+\.woff2)\)/.exec(await fontStyles.text())[1];
assert.equal((await fetch(base + '/festival-fonts/fjalla-one/' + fontPath)).status, 200);
const manifestUrl = new URL('/festival.webmanifest', base);
const manifestResponse = await fetch(manifestUrl);
assert.equal(manifestResponse.status, 200);
const manifest = await manifestResponse.json();
const appScope = new URL(manifest.scope, manifestUrl);
assert.equal(manifest.display, 'standalone');
assert.equal(new URL(manifest.start_url, manifestUrl).href, base + '/');
assert.equal(appScope.href, base + '/');
for (const icon of manifest.icons) {
  const response = await fetch(new URL(icon.src, manifestUrl));
  assert.equal(response.status, 200);
  const { width, height } = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(icon.sizes, width + 'x' + height);
}
const [,initial]=await req('/api/editor');
assert.equal(initial.pages.length,28);
const bitmap=await sharp({create:{width:320,height:240,channels:3,background:'#ff533d'}}).png().toBuffer();
const uploadForm=new FormData();uploadForm.set('image',new Blob([bitmap],{type:'image/png'}),'test-upload.png');
const upload=await fetch(base+'/api/editor',{method:'POST',headers:{...editorHeaders,origin:base},body:uploadForm});assert.equal(upload.status,200);
const asset=await upload.json();assert.equal(asset.width,320);assert.equal(asset.height,240);assert.match(asset.url,/^\/media\//);
const assetResponse=await fetch(base+asset.url);assert.equal(assetResponse.status,200);assert.equal(assetResponse.headers.get('content-type'),'image/webp');
assert.equal(initial.sectionColors['#222453'], 'Dark blue');
const customColor = '#7b35c9';
const appearance={content:'#fff642',buttonBackground:customColor,buttonText:'#222453'};
const route='/en/',block={...newBlock('split'),heading:'TEST BLOCK',color:customColor,appearance,button:'Test link',href:'/en/program/',body:'TEST DESCRIPTION',position:'bottom',image:asset.url,alt:'Test image',focus:{x:10,y:70}};
const dates=initial.draft.festivalDates??initial.defaultDates;
const eventId='00000000-0000-0000-0000-000000000000';
const event={day:dates.start,start:'19:00',end:'21:00',category:'music',titleDa:'Test dansk',titleEn:'Test event',venue:'Example venue',address:'Blågårds Plads 2, 2200 København N',descriptionDa:'Dansk test',descriptionEn:'English test',link:''};
const formColors = {formPanel:'#f43372',formField:customColor,formFieldText:'#fff642',formBorder:'#222453',formAccent:'#47c2c3'};
const draft={...initial.draft,navigationColors:{menuIcon:customColor,languageBackground:'#fff642',languageActiveBackground:'#47c2c3',languageText:'#222453'},customColors:[customColor],sectionAppearance:{'/et_pb_section_2':appearance,
  '/et_pb_section_4':{sponsorLogo:customColor},
  '/pressekit/et_pb_section_1':{pressTile:customColor},
  '/bliv-aktoer/et_pb_section_1':formColors,
  '/bliv-frivillig/teknikservice/et_pb_section_2':formColors},sectionBackgrounds:{...initial.draft.sectionBackgrounds,'/et_pb_section_0':'#f43372','/et_pb_section_2':customColor},mediaLibrary:{...initial.draft.mediaLibrary,[asset.url]:'Test image'},mediaDimensions:{...initial.draft.mediaDimensions,[asset.url]:{width:asset.width,height:asset.height}},blocks:{[route]:[block]},seo:{[route]:{title:'TEST SEO',description:'TEST META',image:asset.url}},programEvents:{[eventId]:event}};
const [invalid]=await req('/api/editor',{action:'save',revision:initial.revision,draft:{...draft,blocks:{[route]:[{...block,href:'javascript:alert(1)'}]}}});assert.equal(invalid.status,400);
const [invalidColor]=await req('/api/editor',{action:'save',revision:initial.revision,draft:{...draft,sectionAppearance:{'/et_pb_section_2':{buttonText:'red'}}}});assert.equal(invalidColor.status,400);
const [unregistered] = await req('/api/editor',{action:'save',revision:initial.revision,draft:{...draft,customColors:[]}});
assert.equal(unregistered.status,400);
const [badPalette] = await req('/api/editor',{action:'save',revision:initial.revision,draft:{...draft,customColors:['#7b35c9;display:none']}});
assert.equal(badPalette.status,400);
const [preview,payload]=await req('/api/editor',{path:route,draft:JSON.stringify(draft)},true);assert.equal(preview.status,200);assert.match(payload,/festival-draft-preview/);
const saves = await Promise.all([0, 1].map(() => req('/api/editor', { action: 'save', revision: initial.revision, draft })));
assert.deepEqual(saves.map(([response]) => response.status).sort(), [200, 409]);
const [,saved] = saves.find(([response]) => response.status === 200);
assert.deepEqual(saved.draft.customColors, [customColor]);
const [,reloaded] = await req('/api/editor');
assert.equal(reloaded.sectionColors[customColor], '#7B35C9');
const [pubResponse,pub]=await req('/api/editor',{action:'publish',revision:saved.revision,draft:saved.draft});assert.equal(pubResponse.status,200,JSON.stringify(pub));
assert(pub.history.length>=1);
const [stale]=await req('/api/editor',{action:'publish',revision:saved.revision,draft});assert.equal(stale.status,409);
const internal=new Set(), external=new Set();
for(const path of initial.pages){
 const [r,html]=await req(path);assert.equal(r.status,200,path);const $=load(html);
 assert.equal($('.fn-native').length,1,path);assert.equal($('main').length,1,path);assert.ok($('main h1').length>=1,path);assert.equal($('img:not([alt])').length,0,path);assert.ok($('.fn-skip').length===1,path);assert.ok($('meta[name=description]').attr('content'),path);
 assert.equal(new URL($('link[rel=canonical]').attr('href')).pathname,path,path);
 const danishPath = path.startsWith('/en/') ? path.slice(3) : path;
 for (const [language, alternate] of Object.entries({'da-DK':danishPath,en:'/en'+danishPath,'x-default':danishPath})) {
   const href=$(`link[rel=alternate][hreflang="${language}"]`).attr('href');
   assert.equal(new URL(href).href,canonicalOrigin+alternate,path);
 }
 assert.ok($('meta[property="og:image"]').attr('content'),path);
 assert.equal($('meta[name=theme-color]').length,1,path);
 assert.equal($('.fn-header-floating').length,1,path);
 assert.equal($('.fn-transition-screen[data-fn-transition-screen]').length,1,path);
 assert.equal($('.fn-transition-screen picture img').length,0,path);
 assert.equal($('.fn-native').attr('data-fn-route'),path);
 assert.ok($('script').toArray().some(el=>$(el).html()?.includes('dataset.fnLandingIntro')),path);
 assert.equal($('.fn-mobile-nav[aria-hidden=true][inert]').length,1,path);
 assert.equal($('.fn-footer-info[data-fn-reveal]').length,1,path);
 assert.ok($('main [data-fn-reveal]').length>0,path);
 assert.equal($('.fn-desktop-nav').length,0,path);
 assert.equal($('.fn-header-floating .fn-menu-toggle').length,1,path);
 assert.equal($('.fn-header-floating .fn-menu-surface').length,1,path);
 const navStyle = $('.fn-header-floating .fn-languages').attr('style');
 assert.match(navStyle,/--fn-language-bg:#fff642/);
 assert.match(navStyle,/--fn-language-active-bg:#47c2c3/);
 assert.match(navStyle,/--fn-language-text:#222453/);
 assert.match($('.fn-header-floating .fn-menu-toggle').attr('style'),/--fn-menu-override:#7b35c9/);
 const activeLanguage = path.startsWith('/en/') ? 'en' : 'da';
 assert.equal($('.fn-languages a[aria-current=page]').attr('lang'), activeLanguage, path);
 assert.equal($('.fn-header-floating .fn-languages a').length,2,path);
 assert.equal($('link[rel=manifest]').attr('href'), manifestUrl.pathname, path);
 for (const link of $('.fn-languages a').toArray()) {
   const href = $(link).attr('href');
   assert.ok(href.startsWith('/') && !href.startsWith('//'), path + ' language link is origin-relative');
   assert.ok(new URL(href, base).href.startsWith(appScope.href), path + ' language link is within app scope');
 }
 assert.equal($('iframe').length,0,path);
 const prefix=path.startsWith('/en/')?'/en/':'/';
 assert.equal($('.fn-footer-social .fn-socials a').length,3,path);
 assert.equal($('.fn-footer-info h2').length,1,path);
 assert.equal($('.fn-footer-info a[href^="mailto:"]').length,1,path);
 assert.deepEqual($('.fn-footer-links a').map((_,a)=>$(a).attr('href')).get(),['program/','om-festivalen/','galleri/','bliv-frivillig/','bliv-aktoer/','kontakt-og-information/'].map(slug=>prefix+slug),path);
 assert.equal($('.fn-footer-date').length,0,path);
 assert.match($('.fn-copyright').text(),/^\s*\d{4} ©/);

 if(path===route){assert.match($('title').text(),/TEST SEO/);assert.equal($('meta[name=description]').attr('content'),'TEST META');assert.match($('.fn-custom-block').text(),/TEST BLOCK/);assert.match($('.fn-custom-block').attr('style'),/background-color:#7b35c9/);assert.match($('.fn-custom-block').attr('style'),/--fn-section-button-bg:#7b35c9/);assert.match($('.fn-block-photo img').attr('style'),/10% 70%/);assert.equal($('.fn-block-photo img').attr('alt'),'Test image');}
 if(path==='/')assert.equal($('.fn-custom-block').length,0);
 if(path==='/'||path==='/en/'){
   const sections=$('.fn-home').children().filter((_,el)=>!$(el).hasClass('fn-custom-block')).toArray();
   assert.deepEqual(sections.map(el=>($(el).attr('class')??'').split(' ').at(-1)),['fn-home-poster','fn-ticker','fn-home-program','fn-home-explore','fn-home-sponsors','fn-countdown']);
   assert.equal($('.fn-home-poster picture source').attr('media'),'(max-width: 700px)');
   assert.equal($('.fn-home-poster img').attr('sizes'),'100vw');
   assert.equal($('.fn-home-poster h1').length,1);
   assert.equal($('.fn-home-intro').length,0);
   assert.equal($('.fn-footer-home').length,1);
   assert.equal($('.fn-home-program .fn-program-promo .fn-actions a').length,1);
   assert.equal($('.fn-home-explore .fn-card').length,3);
   assert.equal($('.fn-home-explore .fn-card[data-fn-reveal=media]').length,3);
   assert.equal($('.fn-home-program h2[data-fn-reveal=heading]').length,1);
   const programStyle = $('.fn-home-program').attr('style');
   assert.match(programStyle,/background-color:#7b35c9/);
   assert.match(programStyle,/--fn-section-content:#fff642/);
   assert.match(programStyle,/--fn-section-button-bg:#7b35c9/);
   assert.match(programStyle,/--fn-section-button-text:#222453/);
   assert.equal($('.fn-home-poster [data-fn-reveal]').length,0);
   assert.equal($('.fn-home-explore .fn-about').length,1);
   assert.deepEqual($('.fn-home-sponsors img').map((_, img) => $(img).attr('alt')).get(), ['Blågårds Apotek']);
   assert.equal($('.fn-home-sponsors button').length,0);
   assert.equal($('#fn-sponsor-tint').children().first().attr('flood-color'),customColor);
   assert.equal($('.fn-home-explore .fn-about a').length,0);
   assert.equal($('meta[name=theme-color]').attr('content'),'#f43372');
   assert.equal($('.fn-countdown [data-unit]').length,4);
 } else { assert.equal($('.fn-home').length,0,path); assert.equal($('.fn-footer-home').length,0,path); }
 if(path.endsWith('/kontakt-og-information/')){
   assert.equal($('a[href^="https://kulturn.kk.dk/"], a[href^="https://goo.gl/maps/"]').length,0);
   for (const url of ['https://kulturogfritidn.kk.dk/huse/stoeberiet','https://kulturogfritidn.kk.dk/huse/noerrebrohallen','https://kulturogfritidn.kk.dk/huse/osramhuset','https://union.kk.dk/om-os']) {
     assert.ok($('a[href="'+url+'"]').length, url);
   }
   const destinations = $('.fn-location').map((_, el) => {
     const url = new URL($(el).attr('href'));
     assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
     assert.equal(url.searchParams.get('api'), '1');
     return url.searchParams.get('query');
   }).get();
   assert.deepEqual(destinations, [
     'Støberiet, Blågårds Plads 5, 2200 København N',
     'Nørrebrohallen, Nørrebrogade 208, 2200 København N',
     'Union, Nørre Allé 7, 2200 København N',
     'Osramhuset, Valhalsgade 4, 2200 København N',
   ]);
 }
 if(path.endsWith('/pressekit/')) {
   assert.equal($('.fn-press-image').length,3);
   assert.doesNotMatch($('[data-fn-section="/pressekit/et_pb_section_1"]').attr('style'),/--fn-press-tile:/);
 }
 if(path.endsWith('/bliv-aktoer/')||path.endsWith('/teknikservice/')) {
   const style = $('.fn-form').closest('[data-fn-section]').attr('style');
   assert.match(style,/--fn-form-panel:#f43372/);
   assert.match(style,/--fn-form-field:#7b35c9/);
   assert.match(style,/--fn-form-field-text:#fff642/);
   assert.match(style,/--fn-form-border:#222453/);
   assert.match(style,/--fn-form-accent:#47c2c3/);
 }
 if(path.endsWith('/bliv-aktoer/')){
   const form=$('.festival-registration');
   assert.match(form.attr('action'),/docs.google.com\/forms|^\/api\/registration$/);
   assert.equal(form.find('input[name=emailAddress][type=email][required]').length,1);
   assert.ok(form.find('label[data-fn-reveal]').length>=12);
   assert.equal(form.find('input[name=emailReceipt][type=checkbox]').length,1);
   assert.equal(form.find('textarea[name="entry.277525198"]').attr('maxlength'),'650');
   for(const name of ['entry.1571165280','entry.1224255946','entry.1438864623','entry.1945692771','entry.1284428325','entry.529466372','entry.1699270401']){
     assert.equal(form.find('[name="'+name+'"][required]').length,1,name);
   }
   for(const name of ['entry.61718688','entry.2136359849'])assert.equal(form.find('[name="'+name+'"]').length,1,name);
   assert.equal(form.find('input[type=datetime-local]').length,1);
   for(const part of ['year','month','day','hour','minute'])assert.equal(form.find('input[name="entry.851811512_'+part+'"]').length,1,part);
 }
 $('a[href]').each((_,el)=>{const h=$(el).attr('href');if(h.startsWith('/')&&!h.startsWith('//')&&!h.startsWith('/media/')&&!h.startsWith('/festival-'))internal.add(h.split(/[?#]/)[0]);else if(/^https?:/.test(h))external.add(h);});
}
const eventPath='/en/program/event/'+eventId+'/';
const [ep,html]=await req(eventPath);assert.equal(ep.status,200);const $=load(html);
const schema=JSON.parse($('script[type="application/ld+json"]').text());assert.equal(schema['@type'],'Event');assert.equal(schema.name,'Test event');assert.match(schema.startDate,/T19:00:00\+02:00$/);
assert.deepEqual(schema.location.address,{'@type':'PostalAddress',streetAddress:'Blågårds Plads 2',addressCountry:'DK',addressLocality:'København N',postalCode:'2200'});
const eventImage=new URL(schema.image[0]);
assert.equal(eventImage.searchParams.get('path'),eventPath);
const eventImageResponse=await fetch(base+eventImage.pathname+eventImage.search);
assert.equal(eventImageResponse.headers.get('content-type'),'image/png');
const [sitemap,xml]=await req('/sitemap.xml');assert.equal(sitemap.status,200);assert(xml.includes(canonicalOrigin+eventPath)&&xml.includes('hreflang="da-DK"')&&xml.includes('hreflang="en"')&&xml.includes('hreflang="x-default"'));
const image=await fetch(base+'/social-image?path=%2Fen%2F');assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');assert((await image.arrayBuffer()).byteLength>5000);
for (const [path, status, origin, type] of [
  ['/api/editor', 403, 'null', 'application/json'],
  ['/api/editor', 400, base, 'application/json'],
  ['/api/editor', 400, base, 'multipart/form-data'],
  ['/api/analytics', 400, base, 'application/json'],
]) {
  const response = await fetch(base + path, { method: 'POST', headers: { ...editorHeaders, origin, 'content-type': type }, body: '{' });
  assert.equal(response.status, status, path);
}
const [,statsBefore]=await req('/api/analytics');
const noTrack=await fetch(base+'/api/analytics',{method:'POST',headers:{origin:base,dnt:'1','content-type':'application/json'},body:JSON.stringify({path:route})});assert.equal(noTrack.status,204);
const [,noTrackStats]=await req('/api/analytics');assert.equal(noTrackStats.total,statsBefore.total);
const [analytics]=await req('/api/analytics',{path:route});assert.equal(analytics.status,204);
const [,stats]=await req('/api/analytics');assert.equal(stats.total,statsBefore.total+1);assert(stats.pages.some(([p])=>p===route));
const broken=[];for(const path of internal){const response=await fetch(base+path,{redirect:'follow'});if(!response.ok)broken.push([path,response.status]);}
const [restore,restored]=await req('/api/editor',{action:'restore',revision:pub.revision,historyId:pub.history[0].id});assert.equal(restore.status,200);assert.deepEqual(restored.published,initial.published);assert(restored.history.length>=2);
for (const path of homeRoutes) {
  const [, html] = await req(path);
  const $ = load(html);
  assert.equal($('meta[name=theme-color]').attr('content'), homeThemes[path], path + ' refreshed after rollback');
}
const [removedEvent] = await req(eventPath);
assert.equal(removedEvent.status, 404, 'rolled-back event no longer resolves');
console.log('Internal link check:',internal.size,'links; broken:',JSON.stringify(broken));
console.log('External links discovered:',external.size);
console.log('All 28 routes, bilingual metadata, OG image, sitemap, blocks, history, publish, restore, event details and aggregate analytics passed.');
if(broken.length)process.exitCode=2;
