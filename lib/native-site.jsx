import React from 'react';
import { langFor, routeFor, localized, image, sectionStyle, optimized, Header, Footer, Arrow, Button, SiteLink } from './native-chrome.jsx';
import { fontSettings } from './design.js';
import { imageKey, paletteCSS } from './appearance.js';
import { categories, publishedEvents } from './program.js';
import { festivalDates, festivalDaysFor, formatDates, countdownDate } from './festival-dates.js';
import { copy, copyLink } from './content-copy.js';
import PublicInteractions from './native-interactions.jsx';
import {eventAt,eventRoute,eventSchema} from './seo.js';
import Blocks from './native-blocks.jsx';
import {focusStyle} from './editorial.js';
import InnerPage from './native-inner.jsx';
import SponsorSlideshow from './native-sponsors.jsx';
import {posterArtwork} from './festival-artwork.js';

const assets = '/festival-assets/wp-content/uploads/';
const photos = [
  assets + '2026/02/48-Timer-Festival-2025-Afslutning_-Sammen-Om-Noerrebroparken-Fotograf-Christina-Filo.jpg',
  assets + '2025/05/DB5A0599.jpg',
  assets + '2024/01/48TF-Drone-mov-image.jpg',
];
const sponsors = [
  ['William Demant Fonden', '2024/05/William_Demant_Fonden_white.png'],
  ['Spar Nord Fonden', '2024/05/SPARNORD.png'],
  ['Nordea-fonden', '2024/05/NORDEA.png'],
  ['Nørrebrohallen', '2021/02/Untitled-7.png'],
  ['Blågården', '2021/02/Blaagaarden.png'],
  ['Københavns Kommune', '2021/02/Koebenhavns_Kommune_nyt_logo-983x1024-1.png'],
  ['Nørrebro Lokaludvalg', '2021/01/Untitled-7.png'],
  ['Union', '2021/01/Untitled-5.png'],
  ['Områdefornyelsen ved Skjolds Plads', '2024/05/OMF.png'],
];
function Picture({ src, alt, sizes, eager = false, className, mobile, focus }) {
  const widths = eager ? [384, 640, 828, 1080, 1440, 1920] : [384, 640, 828, 1080, 1440];
  const candidates = value => widths.map(width => optimized(value, width, eager ? 85 : 75) + ' ' + width + 'w').join(', ');
  return <picture className={className}>
    {mobile && <source media="(max-width: 700px)" srcSet={candidates(mobile)} sizes="100vw"/>}
    <img src={optimized(src, 828, eager ? 85 : 75)} srcSet={candidates(src)} sizes={sizes}
      style={focusStyle(focus)} data-original={src} data-mobile-original={mobile} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async"/>
  </picture>;
}

function Countdown({ lang, document, sectionId = 'countdown' }) {
  return <section className="fn-section fn-countdown" data-fn-section={sectionId} style={sectionStyle(document,sectionId,'var(--fn-yellow)')}>
    <div className="fn-wrap">
      <h2 className="fn-display" data-fn-reveal="heading">{copy(document,'shared.'+lang,'countdown.heading')}</h2>
      <div className="fn-countdown-grid" data-fn-stagger data-fn-countdown data-date={countdownDate(festivalDates(document))}>
        {[['days','Dage','Days'],['hours','Timer','Hours'],['minutes','Minutter','Minutes'],['seconds','Sekunder','Seconds']].map(([key,da,en]) => <div key={key} data-fn-reveal><strong data-unit={key}>–</strong><span>{localized(lang,da,en)}</span></div>)}
      </div>
    </div>
  </section>;
}

function Home({ lang, document }) {
  const route=routeFor(lang);
  const text=key=>copy(document,route,key);
  const link=key=>copyLink(document,route,key);
  const dates=festivalDates(document);
  const dateLabel=formatDates(dates,lang);
  const events = publishedEvents(document.programEvents);
  const {desktop:mainPoster,mobile:phonePoster}=posterArtwork(document);
  const ratio=src=>{const size=document.mediaDimensions?.[src];return size?size.width+" / "+size.height:"1054 / 1492";};
  const exploreBackground=sectionStyle(document,'/et_pb_section_3','var(--fn-teal)');
  return <>
    <section className="fn-hero fn-home-poster" data-fn-section="/et_pb_section_0" style={{...sectionStyle(document,'/et_pb_section_0','var(--fn-coral)'),"--poster-aspect":ratio(mainPoster),"--poster-mobile-aspect":ratio(phonePoster)}}>
      <div className="fn-sr-only"><p>{text('hero.eyebrow')}</p><h1>{text('hero.title1')} {text('hero.title2')}</h1></div>
      <div className="fn-hero-art"><Picture src={mainPoster} mobile={phonePoster} alt={localized(lang,'Illustreret festivalplakat','Illustrated festival poster')} sizes="100vw" eager/></div>
    </section>
    <div className="fn-ticker" data-fn-section="/et_pb_section_1" style={sectionStyle(document,'/et_pb_section_1','var(--fn-teal)')}>
      <span className="fn-sr-only">{dateLabel} · Nørrebro</span>
      <div className="fn-ticker-track" aria-hidden="true">{[0,1].map(copy => <div key={copy}>{[0,1,2,3].map(i => <span key={i}>{dateLabel.toUpperCase()} <b aria-hidden="true">·</b> NØRREBRO</span>)}</div>)}</div>
    </div>
    <section className="fn-section fn-home-program" data-fn-section="/et_pb_section_2" style={sectionStyle(document,'/et_pb_section_2','var(--fn-coral)')}>
      <div className="fn-wrap fn-program-promo">
        <h2 className="fn-display" data-fn-reveal="heading">{text('program.heading')}</h2>
        <div data-fn-stagger><h3 data-fn-reveal="heading">{text(events.length?'program.available':'program.coming')}</h3>
          <p data-fn-reveal>{text(events.length?'program.availableBody':'program.comingBody')}</p>
          <div className="fn-actions" data-fn-reveal>
            {events.length ? <Button href={link('program.button').href}>{link('program.button').text}</Button> : <Button href={link('program.facebook').href}>{link('program.facebook').text}</Button>}
          </div>
        </div>
      </div>
    </section>
    <section className="fn-section fn-home-explore" data-fn-section="/et_pb_section_3" style={{...exploreBackground, '--fn-tile-caption':exploreBackground.backgroundColor}}>
      <div className="fn-wrap">
        <h2 className="fn-sr-only">{text('explore.heading')}</h2>
        <div className="fn-cards" data-fn-stagger>
          {['card.participate','card.program','card.gallery'].map((key,index) => <SiteLink className="fn-card" data-fn-reveal="media" key={key} href={link(key).href}><Picture src={image(document,photos[index])} focus={document.imageFocus?.[imageKey(photos[index])]} alt="" sizes="(max-width: 700px) 90vw, 32vw"/><div><h3>{link(key).text}</h3><Arrow/></div></SiteLink>)}
        </div>
        <div className="fn-about">
          <h2 data-fn-reveal="heading">{text('about.heading')}</h2>
          <div>
            <p data-fn-reveal>{text('hero.intro')}</p>
            <p data-fn-reveal>{text('about.body')}</p>
          </div>
        </div>
      </div>
    </section>
    <section className="fn-section fn-sponsors fn-home-sponsors" data-fn-section="/et_pb_section_4" style={sectionStyle(document,'/et_pb_section_4','var(--fn-teal)')}>
      <div className="fn-wrap">
        <h2 className="fn-display" data-fn-reveal="heading">{text('sponsors.heading')}</h2>
        <SponsorSlideshow lang={lang} slides={sponsors.map(([name,src])=>{const original=image(document,assets+src);return {name,original,src:optimized(original,640)};})}/>
      </div>
    </section>
    <Countdown lang={lang} document={document}/>
  </>;
}

function dayLabel(day, lang) {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'da-DK', { weekday:'long', day:'numeric', month:'short', timeZone:'UTC' }).format(new Date(day + 'T12:00:00Z'));
}

function Program({ lang, document }) {
  const route=routeFor(lang,'program');
  const text=key=>copy(document,route,key);
  const link=key=>copyLink(document,route,key);
  const dates=festivalDates(document);
  const dateLabel=formatDates(dates,lang);
  const events = publishedEvents(document.programEvents);
  const venues = [...new Set(events.map(event => event.venue))].sort((a,b) => a.localeCompare(b));
  const en = lang === 'en';
  return <>
    <section className="fn-program-banner" data-fn-section="/program/et_pb_section_0" style={sectionStyle(document,'/program/et_pb_section_0','var(--fn-teal)')}><div className="fn-wrap"><p className="fn-eyebrow">{dateLabel} · Nørrebro</p><h1>{text('page.title')}</h1><p className="fn-lead" data-fn-reveal>{text('page.intro')}</p></div></section>
    <section className="fn-section fn-program" data-fn-section="/program/et_pb_section_1" style={sectionStyle(document,'/program/et_pb_section_1','var(--fn-yellow)')}>
      <div className="fn-wrap">
        {events.length ? <>
          <form className="fn-filters" data-fn-filters data-fn-reveal>
            <label>{localized(lang,'Søg','Search')}<input name="search" type="search" placeholder={localized(lang,'Arrangement eller sted','Event or venue')}/></label>
            <label>{localized(lang,'Dag','Day')}<select name="day"><option value="">{localized(lang,'Alle dage','All days')}</option>{festivalDaysFor(dates).map(day => <option key={day} value={day}>{dayLabel(day,lang)}</option>)}</select></label>
            <label>{localized(lang,'Kategori','Category')}<select name="category"><option value="">{localized(lang,'Alle kategorier','All categories')}</option>{Object.entries(categories).map(([id,name])=><option value={id} key={id}>{name[lang]}</option>)}</select></label>
            <label>{localized(lang,'Sted','Location')}<select name="venue"><option value="">{localized(lang,'Alle steder','All locations')}</option>{venues.map(venue => <option value={venue} key={venue}>{venue}</option>)}</select></label>
            <button type="reset">{localized(lang,'Nulstil','Reset')}</button>
          </form>
          <p className="fn-results" data-fn-results aria-live="polite" data-label={localized(lang,'arrangementer','events')}>{events.length} {localized(lang,'arrangementer','events')}</p>
          <div className="fn-event-grid" data-fn-stagger>
            {events.map(event => <article className="fn-event" key={event.id} data-fn-reveal data-fn-event data-day={event.day} data-category={event.category} data-venue={event.venue}>
              <div className="fn-event-meta"><span>{categories[event.category][lang]}</span><span>{dayLabel(event.day,lang)} · {event.start}{event.end && '–'+event.end}</span></div>
              <h2><SiteLink href={eventRoute(event.id,lang)}>{en ? event.titleEn : event.titleDa}</SiteLink></h2><p className="fn-event-venue">{event.venue}{event.address && ' · ' + event.address}</p>
              {(en ? event.descriptionEn : event.descriptionDa) && <p>{en ? event.descriptionEn : event.descriptionDa}</p>}
              {event.link && <a className="fn-text-link" href={event.link} target="_blank" rel="noreferrer">{localized(lang,'Læs mere','More information')} <Arrow/></a>}
            </article>)}
          </div>
          <p data-fn-no-results hidden>{localized(lang,'Ingen arrangementer matcher dine filtre.','No events match your filters.')}</p>
        </> : <div className="fn-empty-program" data-fn-stagger><h2 className="fn-display" data-fn-reveal="heading">{text('empty.heading')}</h2><p data-fn-reveal>{text('empty.body')}</p><div className="fn-actions" data-fn-reveal><Button href={link('empty.participate').href}>{link('empty.participate').text}</Button><Button secondary href={link('empty.facebook').href}>{link('empty.facebook').text}</Button></div></div>}
      </div>
    </section>
    <Countdown lang={lang} document={document}/>
  </>;
}

function EventPage({event,lang,document}){
 const en=lang==='en';const schema=eventSchema(event,lang,document);
 return <><section className="fn-program-banner" data-fn-section="/program/et_pb_section_0" style={sectionStyle(document,'/program/et_pb_section_0','var(--fn-teal)')}><div className="fn-wrap"><SiteLink className="fn-text-link" href={routeFor(lang,'program')}>{localized(lang,'Tilbage til program','Back to programme')}</SiteLink><p className="fn-eyebrow">{categories[event.category][lang]} · {dayLabel(event.day,lang)} · {event.start}{event.end&&'–'+event.end}</p><h1>{en?event.titleEn:event.titleDa}</h1></div></section><section className="fn-section" data-fn-section="/program/et_pb_section_1" style={sectionStyle(document,'/program/et_pb_section_1','var(--fn-yellow)')}><div className="fn-wrap fn-block-copy"><h2 data-fn-reveal="heading">{event.venue}</h2><p data-fn-reveal>{event.address}</p><p data-fn-reveal style={{whiteSpace:'pre-line'}}>{en?event.descriptionEn:event.descriptionDa}</p>{event.link&&<Button data-fn-reveal href={event.link}>{localized(lang,'Læs mere','More information')}</Button>}</div></section>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>}</>;
}

export function nativeTheme(document) {
  const fonts = fontSettings(document.fonts,document.typography);
  return { hrefs:fonts.hrefs, css:paletteCSS(document.colors ?? {}) + fonts.css };
}

export function NativeContent({ route, document, preview=false, previewVersion=0, registrationEnabled=false }) {
  const lang = langFor(route);
  const home = route === '/' || route === '/en/';
  const program = route === '/program/' || route === '/en/program/';
  const event=eventAt(route,document);
  const theme = nativeTheme(document);
  return <div className={home?"fn-native fn-native-home":"fn-native"} lang={lang} data-fn-route={route}>
    {theme.hrefs.map(href => <link key={href} rel="stylesheet" href={href} precedence="festival-fonts"/>)}
    <style>{theme.css}</style>
    <Header route={route} document={document}/>
    <main id="main-content" tabIndex={-1} className={home?"fn-main fn-home":"fn-main"}><Blocks route={route} document={document} position="top"/>{event?<EventPage event={event} lang={lang} document={document}/>:home ? <Home lang={lang} document={document}/> : program ? <Program lang={lang} document={document}/> : <InnerPage route={route} document={document} Countdown={Countdown} registrationEnabled={registrationEnabled} preview={preview}/>}<Blocks route={route} document={document} position="bottom"/></main>
    <Footer route={route} document={document}/>
    <PublicInteractions route={route} preview={preview} previewVersion={previewVersion}/>
  </div>;
}
