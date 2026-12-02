'use client';
import React, { useState, useRef } from 'react';
import { localized } from './localized.js';
import { SHEET_FIELDS } from './registration.js';
import {formatDates} from './festival-dates.js';

const googleForm = 'https://docs.google.com/forms/d/e/1FAIpQLSesX0h6Yt-ntVELaqKKa_OOcK7HpeObnViNx4nepZL5zpsruw';

const fieldLimits = Object.fromEntries(SHEET_FIELDS.map(([name, , max]) => [name, max]));

function useSheetSubmission(endpoint) {
  const [status, setStatus] = useState('idle');
  const latest = useRef(null);
  const sending = useRef(false);

  async function send(form, details) {
    if (sending.current || status === 'success') return null;
    sending.current = true;
    setStatus('sending');
    try {
      const fields = Object.fromEntries(new FormData(form));
      const payload = { ...details, fields, website: fields.website || '' };
      const key = JSON.stringify(payload);
      if (latest.current?.key !== key) latest.current = { key, id: crypto.randomUUID() };
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, id: latest.current.id }),
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) {
        setStatus(result?.error === 'rate_limit' ? 'rate' : 'error');
        return null;
      }
      setStatus('success');
      return { result, fields };
    } catch {
      setStatus('error');
      return null;
    } finally {
      sending.current = false;
    }
  }

  function reset() {
    latest.current = null;
    setStatus('idle');
  }

  return { status, send, reset };
}

export function EventRegistration({lang,dates,sheetEnabled=false}) {
  const [date,setDate] = useState('');
  const [receiptFailed,setReceiptFailed] = useState(false);
  const { status, send, reset } = useSheetSubmission('/api/registration');
  async function submit(event) {
    if (!sheetEnabled) return;
    event.preventDefault();
    const accepted = await send(event.currentTarget, { language: lang, date });
    if (accepted) setReceiptFailed(accepted.fields.emailReceipt === 'true' && !accepted.result.receiptSent);
  }

  const parts=date.split(/[-T:]/);
  const fields=[
    ['emailAddress','E-mailadresse','Email address','email',true,'email'],
    ['entry.1571165280','Arrangementets navn','Event name','text',true],
    ['entry.277525198','Tekst til festivalprogrammet (maks. 650 tegn inklusive mellemrum)','Programme description (up to 650 characters including spaces)','textarea'],
    ['entry.61718688','Beskriv idéen til arrangementet, hvad der skal ske, hvad der gør det særligt, og om noget skal koordineres','Describe the event idea, what will happen, what makes it special, and any coordination needs','textarea'],
    ['entry.1224255946','Arrangørnavn til programmet','Organiser name for the programme','text',true],
    ['entry.1438864623','Sted','Venue','text',true],
    ['entry.1945692771','Adresse','Address','text',true],
  ];
  const field=([name,da,en,type,required,autoComplete])=><label key={name} data-fn-reveal>{localized(lang,da,en)}{required?' *':''}
    {type==='textarea'?<textarea name={name} rows={4} required={required} maxLength={fieldLimits[name]}/>:<input name={name} type={type} required={required} maxLength={fieldLimits[name]} autoComplete={autoComplete}/>}
  </label>;
  const choice=(id,da,en)=> <label data-fn-reveal>{localized(lang,da,en)} *<select name={'entry.'+id} required defaultValue=""><option value="">{localized(lang,'Vælg','Choose')}</option><option value="Ja">{localized(lang,'Ja','Yes')}</option><option value="Nej">{localized(lang,'Nej','No')}</option></select></label>;
  if(status==='success')return <div className="fn-form festival-registration" role="status"><h2>{localized(lang,'Tak for din tilmelding!','Thank you for registering!')}</h2><p>{localized(lang,'Din tilmelding er modtaget.','Your registration has been received.')}</p>{receiptFailed&&<p>{localized(lang,'Vi kunne ikke sende en kopi via e-mail. Din tilmelding er stadig gemt.','We could not send your email copy, but your registration is saved.')}</p>}<button type="button" className="fn-button" onClick={()=>{reset();setDate('');setReceiptFailed(false);}}>{localized(lang,'Tilmeld et andet arrangement','Register another event')}</button></div>;
  return <form className="fn-form festival-registration" method="post" action={sheetEnabled?'/api/registration':googleForm+'/formResponse'} onSubmit={submit}>
    <h2 data-fn-reveal="heading">{localized(lang,'Tilmeld dit arrangement','Register your event')}</h2>
    {fields.map(field)}
    <label data-fn-reveal>{localized(lang,'Dag og tid for arrangementet','Event date and time')} ({formatDates(dates,lang)})
      <input type="datetime-local" value={date} onChange={event=>setDate(event.target.value)}/>
    </label>
    {['year','month','day','hour','minute'].map((part,index)=><input type="hidden" key={part} name={'entry.851811512_'+part} value={parts[index]??''} disabled={!date}/>)}
    {choice(529466372,'Er arrangementet egnet til børn og familier?','Is the event suitable for children and families?')}
    {field(['entry.1284428325','Telefon','Phone','tel',true,'tel'])}
    {choice(1699270401,'Kræves der tilmelding?','Is advance registration required?')}
    {field(['entry.2136359849','Link til Facebook-event','Facebook event link','url'])}
    <label className="fn-form-checkbox" data-fn-reveal><input type="checkbox" name="emailReceipt" value="true"/>{localized(lang,'Send mig en kopi af mine svar','Send me a copy of my responses')}</label>
    {sheetEnabled&&<label className="fn-sr-only" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>}
    <button className="fn-button" data-fn-reveal type="submit" disabled={status==='sending'}>{status==='sending'?localized(lang,'Sender…','Sending…'):localized(lang,'Send tilmelding','Submit registration')}</button>
    {status==='error'&&<p role="alert">{localized(lang,'Tilmeldingen kunne ikke bekræftes. Prøv igen – dine svar er bevaret.','Registration could not be confirmed. Please try again; your answers are preserved.')}</p>}
    {status==='rate'&&<p role="alert">{localized(lang,'Vent lidt, før du prøver igen.','Please wait a little before trying again.')}</p>}
    {!sheetEnabled&&<a className="fn-text-link" data-fn-reveal href={googleForm+'/viewform'}>{localized(lang,'Åbn formularen hos Google','Open the form on Google')}</a>}
  </form>;
}

const teams = [
  ['PR & Kommunikation','PR & Kommunikation','PR & communication','pr-kommunikation'],
  ['Fotograf-team','Fotograf-team','Photo team','fotograf-team'],
  ['Event-team','Event-team','Event team',''],
  ['Teknikservice','Teknikservice','Technical team','teknikservice'],
];

export function VolunteerRegistration({lang,route,sheetEnabled=false,preview=false}) {
  const defaultTeam=teams.find(team=>team[3]&&route.includes('/'+team[3]+'/'))?.[0]??teams[0][0];
  const [selected,setSelected]=useState([defaultTeam]);
  const { status, send, reset } = useSheetSubmission('/api/volunteer-form');
  function submit(event) {
    event.preventDefault();
    if (preview || !sheetEnabled || !selected.length) return;
    void send(event.currentTarget, { language: lang, route, teams: selected });
  }
  if(status==='success')return <div className="fn-form fn-volunteer-form" role="status"><h2>{localized(lang,'Tak for din tilmelding!','Thank you for signing up!')}</h2><p>{localized(lang,'Din frivilligtilmelding er modtaget.','Your volunteer application has been received.')}</p><button type="button" className="fn-button" onClick={()=>{reset();setSelected([defaultTeam]);}}>{localized(lang,'Send en ny tilmelding','Submit another application')}</button></div>;
  return <form className="fn-form fn-volunteer-form" action="/api/volunteer-form" method="post" onSubmit={submit}>
    <label data-fn-reveal>{localized(lang,'Navn','Name')} *<input name="name" autoComplete="name" required maxLength={250}/></label>
    <label data-fn-reveal>{localized(lang,'E-mailadresse','Email address')} *<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
    <label data-fn-reveal>{localized(lang,'Telefonnummer','Phone number')} *<input name="phone" type="tel" autoComplete="tel" required maxLength={80}/></label>
    <fieldset className="fn-form-teams" data-fn-reveal><legend>Team *</legend>{teams.map(([value,da,en])=><label key={value}><input type="checkbox" checked={selected.includes(value)} onChange={event=>setSelected(previous=>event.target.checked?[...previous,value]:previous.filter(item=>item!==value))}/>{localized(lang,da,en)}</label>)}</fieldset>
    <label data-fn-reveal>{localized(lang,'Besked','Message')} *<textarea name="message" rows={5} required maxLength={4000}/></label>
    <label className="fn-sr-only" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <button className="fn-button" data-fn-reveal type="submit" disabled={!sheetEnabled||preview||!selected.length||status==='sending'}>{status==='sending'?localized(lang,'Sender…','Sending…'):localized(lang,'Indsend','Submit')}</button>
    {!sheetEnabled&&!preview&&<p role="status">{localized(lang,'Tilmeldingen er midlertidigt utilgængelig. Kontakt festivalen på kontakt@48timerfestival.dk.','Registration is temporarily unavailable. Contact the festival at kontakt@48timerfestival.dk.')}</p>}
    {status==='error'&&<p role="alert">{localized(lang,'Tilmeldingen kunne ikke bekræftes. Prøv igen – dine svar er bevaret.','Your application could not be confirmed. Please try again; your answers are preserved.')}</p>}
    {status==='rate'&&<p role="alert">{localized(lang,'Vent lidt, før du prøver igen.','Please wait a little before trying again.')}</p>}
  </form>;
}
