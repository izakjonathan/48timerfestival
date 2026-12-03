import pages from './pages.js';
import {imageKey,browserThemeColor} from './appearance.js';
import archivedMedia from '../content/archived-media.json';
import {festivalDates,formatDates} from './festival-dates.js';
import {completeEvent,eventPathPattern} from './program.js';
const officialOrigin='https://www.48timerfestival.dk';
export const siteOrigin=()=>{try{return new URL(process.env.FESTIVAL_SITE_URL||officialOrigin).origin}catch{return officialOrigin}};
export const absolute=(path)=>new URL(path,siteOrigin()).href;
export const alternateRoutes=route=>{const da=route.startsWith('/en/')?route.slice(3):route;return {da,en:'/en'+da};};
export function alternateURLs(route){
 const {da,en}=alternateRoutes(route);
 return {'da-DK':absolute(da),en:absolute(en),'x-default':absolute(da)};
}
export function websiteSchema(){
 return {'@context':'https://schema.org','@type':'WebSite',name:'48TIMER Festival',alternateName:'48 Timer Festival',url:absolute('/')};
}
export function viewportFor(route,doc={}){
 const top=doc.blocks?.[route]?.find(block=>block.position==='top'&&!block.hidden);
 if(top?.color)return {themeColor:top.color};
 const {da}=alternateRoutes(route);
 if(da==='/')return {themeColor:browserThemeColor(doc,true)};
 const first=pages[route]?.content?.[0];
 const section=da==='/program/'?{id:'/program/et_pb_section_0',color:'var(--fn-teal)'}:da==='/bliv-partner/'?{id:'/bliv-partner/content',color:'var(--fn-coral)'}:first??{color:'var(--fn-teal)'};
 const palette={'var(--fn-coral)':doc.colors?.['2b141e']??'#ff533d','var(--fn-teal)':doc.colors?.['b39a9b']??'#47c2c3','var(--fn-yellow)':doc.colors?.['f9f5c7']??'#fff642'};
 const color=doc.sectionBackgrounds?.[section.id]??palette[section.color]??section.color;
 return {themeColor:/^#[0-9a-f]{6}$/i.test(color??'')?color:browserThemeColor(doc,true)};
}

const descriptions={
 '/':['Oplev musik, kunst, mad og fællesskab på Nørrebro i København, når 48TIMER Festival finder sted','Discover live music, art, food and community events in Nørrebro, Copenhagen, at 48TIMER Festival on'],
 '/program/':['Find koncerter, kunst og lokale arrangementer på Nørrebro i programmet for 48TIMER Festival.','Find concerts, art and community events in Nørrebro, Copenhagen, in the 48TIMER Festival programme.'],
 '/galleri/':['Se billeder fra 48TIMER Festival på Nørrebro.','Discover photographs from 48TIMER Festival in Nørrebro.'],
 '/kort/':['Udforsk festivalkortet og tidligere arrangementer.','Explore the festival map and archived events.'],
 '/om-festivalen/':['Læs om 48TIMER Festival og fællesskabet på Nørrebro.','Learn about 48TIMER Festival and the Nørrebro community.'],
 '/pressekit/':['Find presseinformation og festivalens logoer.','Find festival press information and logos.'],
 '/kontakt-og-information/':['Kontakt festivalen og find praktiske oplysninger.','Contact the festival and find practical information.'],
 '/bliv-partner/':['Bliv samarbejdspartner med 48TIMER Festival.','Become a partner of 48TIMER Festival.'],
 '/bliv-frivillig/':['Vær frivillig og vær med til at skabe festivalen.','Volunteer and help create the festival.'],
 '/bliv-aktoer/':['Bliv aktør og skab et arrangement til 48TIMER Festival.','Get involved and create an event for 48TIMER Festival.'],
 '/bliv-en-del-af-festivalen/':['Find måder at blive en del af festivalen på.','Find ways to be part of the festival.'],
 '/bliv-frivillig/fotograf-team/':['Bliv en del af festivalens fotografteam.','Join the festival photography team.'],
 '/bliv-frivillig/pr-kommunikation/':['Bliv frivillig med PR og kommunikation.','Volunteer with the festival PR and communications team.'],
 '/bliv-frivillig/teknikservice/':['Bliv frivillig i festivalens teknikteam.','Volunteer with the festival technical team.'],
};
const labels={'/':['48TIMER Festival','48TIMER Festival'],'/program/':['Program','Programme'],'/galleri/':['Galleri','Gallery'],'/kort/':['Festivalkort','Festival map'],'/om-festivalen/':['Om festivalen','About the festival'],'/pressekit/':['Pressekit','Press kit'],'/kontakt-og-information/':['Kontakt og information','Contact and information'],'/bliv-partner/':['Bliv partner','Become a partner'],'/bliv-frivillig/':['Bliv frivillig','Volunteer'],'/bliv-aktoer/':['Bliv aktør','Get involved'],'/bliv-en-del-af-festivalen/':['Bliv en del af festivalen','Be part of the festival'],'/bliv-frivillig/fotograf-team/':['Fotograf-team','Photo team'],'/bliv-frivillig/pr-kommunikation/':['PR og kommunikation','PR and communications'],'/bliv-frivillig/teknikservice/':['Teknikservice','Technical team']};
const posterKey=imageKey('/festival-assets/wp-content/uploads/2026/02/48-timer-plakat-til-hjemmeside-1.png');
export function defaultSEO(route,doc={}){
 const en=route.startsWith('/en/'),{da}=alternateRoutes(route),i=en?1:0;
 const label=labels[da]?.[i]??'48TIMER Festival';
 const dates=festivalDates(doc),year=dates.start.slice(0,4);
 const title=da==='/'?`48TIMER Festival ${year} | ${en?'Nørrebro, Copenhagen':'Kulturfestival på Nørrebro'}`:
   (da==='/program/'?`${label} ${year}`:label)+' | 48TIMER Festival';
 const description=da==='/'?`${descriptions['/'][i]} ${formatDates(dates,en?'en':'da')}.`:descriptions[da]?.[i];
 const banner=pages[route]?.content?.find(s=>s.type==='banner'&&s.image)?.image;
 const key=banner?imageKey(banner):posterKey;
 return {title,description,image:doc.images?.[key]??archivedMedia[key]??doc.images?.[posterKey]??archivedMedia[posterKey]};
}
export function eventAt(route,document){
 const match=route.match(eventPathPattern);
 const event=match&&document.programEvents?.[match[1]];
 return event&&completeEvent(event)?{...event,id:match[1]}:undefined;
}
export function eventRoute(id,lang='da'){return (lang==='en'?'/en':'')+'/program/event/'+id+'/';}
function socialImageURL(route,image,title){
 const params=new URLSearchParams({path:route,v:(image?.split('/').at(-1)??'')+'-'+title.slice(0,80)});
 return absolute('/social-image?'+params);
}
export function metadataFor(route,doc){
 const en=route.startsWith('/en/'),event=eventAt(route,doc);
 const defaults=defaultSEO(route,doc),edits=doc.seo?.[route]??{};
 const title=event?(en?event.titleEn:event.titleDa)+' | 48TIMER Festival':edits.title||defaults.title;
 const eventDate=event&&formatDates({start:event.day,end:event.day},en?'en':'da');
 const description=event?((en?event.descriptionEn:event.descriptionDa).trim()||`${event.venue} · ${eventDate} · ${event.start}`).slice(0,320):edits.description||defaults.description;
 const image=edits.image||defaults.image;
 const images=[{url:socialImageURL(route,image,title),width:1200,height:630,alt:title}];
 const canonical=absolute(route);
 return {title,description,metadataBase:new URL(siteOrigin()),alternates:{canonical,languages:alternateURLs(route)},openGraph:{title,description,url:canonical,siteName:'48TIMER Festival',locale:en?'en_GB':'da_DK',alternateLocale:[en?'da_DK':'en_GB'],type:'website',images},twitter:{card:'summary_large_image',title,description,images:images.map(i=>i.url)}};
}
function dateTime(day,time){
 const hour=new Date(day+'T12:00:00Z');
 const offset=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',timeZoneName:'longOffset'}).formatToParts(hour).find(p=>p.type==='timeZoneName').value.replace('GMT','')||'+00:00';
 return day+'T'+time+':00'+offset;
}
export function eventSchema(event,lang,doc){
 const address=event.address.trim().replace(/,\s*(?:DK|Danmark|Denmark)$/i,'');
 if(!address)return null;
 const withPostcode=address.match(/^(.+?)(?:,\s*|\s+)(\d{4})\s+([^,]+)$/);
 const [street,city]=address.split(/,\s*/,2);
 const postalAddress={'@type':'PostalAddress',streetAddress:withPostcode?.[1]??street,addressCountry:'DK'};
 const locality=withPostcode?.[3]??city;
 if(locality)postalAddress.addressLocality=locality;
 if(withPostcode)postalAddress.postalCode=withPostcode[2];
 const en=lang==='en',route=eventRoute(event.id,lang),name=en?event.titleEn:event.titleDa;
 const metadata=metadataFor(route,doc);
 const result={'@context':'https://schema.org','@type':'Event',name,startDate:dateTime(event.day,event.start),eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',eventStatus:'https://schema.org/EventScheduled',location:{'@type':'Place',name:event.venue,address:postalAddress},url:absolute(route),organizer:{'@type':'Organization',name:'48TIMER Festival',url:absolute('/')},image:metadata.twitter.images};
 const description=en?event.descriptionEn:event.descriptionDa;if(description)result.description=description;
 if(event.end){let end=event.day;if(event.end<event.start)end=new Date(Date.parse(end)+86400000).toISOString().slice(0,10);result.endDate=dateTime(end,event.end);}
 return result;
}
