'use client';
import React, { useState, useRef, useEffect, useId } from 'react';
import { localized } from './localized.js';
import { SHEET_FIELDS, addressField, venueField, venueRequestField } from './registration.js';
import {formatDates} from './festival-dates.js';

const googleForm = 'https://docs.google.com/forms/d/e/1FAIpQLSesX0h6Yt-ntVELaqKKa_OOcK7HpeObnViNx4nepZL5zpsruw';

const fieldLimits = Object.fromEntries(SHEET_FIELDS.map(([name, , max]) => [name, max]));

function FocusMessage({ as: Element = 'p', children, ...props }) {
  const target = useRef(null);
  useEffect(() => { target.current?.focus(); }, []);
  return <Element {...props} ref={target} tabIndex={-1}>{children}</Element>;
}

function useFieldValidation(lang) {
  const id = useId();
  const summary = useRef(null);
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { if (attempt) summary.current?.focus(); }, [attempt]);

  function validate(form) {
    const next = {};
    for (const field of form.elements) {
      if (!field.name || !field.willValidate) continue;
      const value = field.value.trim();
      if (field.required && !value) {
        next[field.name] = localized(lang, 'Udfyld dette felt.', 'Fill in this field.');
      } else if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        next[field.name] = localized(lang, 'Indtast en gyldig e-mailadresse.', 'Enter a valid email address.');
      } else if (field.type === 'url' && value && (field.validity.typeMismatch || !/^https?:\/\//i.test(value))) {
        next[field.name] = localized(lang, 'Indtast et link, der starter med https:// eller http://.', 'Enter a link starting with https:// or http://.');
      } else if (!field.validity.valid) {
        next[field.name] = field.validationMessage;
      }
    }
    setErrors(next);
    if (!Object.keys(next).length) return true;
    setAttempt(value => value + 1);
    return false;
  }

  function clearFields(...names) {
    setErrors(previous => {
      if (!names.some(name => Object.hasOwn(previous, name))) return previous;
      const next = { ...previous };
      for (const name of names) delete next[name];
      return next;
    });
  }
  const clear = event => clearFields(event.target.name);

  const fieldProps = name => errors[name] ? { 'aria-invalid': true, 'aria-describedby': id + '-' + name } : {};
  const fieldError = name => errors[name] && <span id={id + '-' + name} className="fn-field-error">{errors[name]}</span>;
  const errorSummary = Object.keys(errors).length > 0 && <p ref={summary} tabIndex={-1} role="alert" className="fn-field-error">
    {localized(lang, 'Ret de markerede felter, og prøv igen.', 'Check the marked fields and try again.')}
  </p>;
  return { validate, clear, clearFields, fieldProps, fieldError, errorSummary };
}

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
  const [needsVenue,setNeedsVenue] = useState(false);
  const venueHintId = useId();
  const { status, send, reset } = useSheetSubmission('/api/registration');
  const { validate, clear, clearFields, fieldProps, fieldError, errorSummary } = useFieldValidation(lang);
  async function submit(event) {
    if (!sheetEnabled) return;
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    const accepted = await send(event.currentTarget, { language: lang });
    if (accepted) setReceiptFailed(accepted.fields.emailReceipt === 'true' && !accepted.result.receiptSent);
  }

  const parts=date.split(/[-T:]/);
  const fields=[
    ['emailAddress','E-mailadresse','Email address','email',true,'email'],
    ['entry.1571165280','Arrangementets navn','Event name','text',true],
    ['entry.277525198','Tekst til festivalprogrammet (maks. 650 tegn inklusive mellemrum)','Programme description (up to 650 characters including spaces)','textarea'],
    ['entry.61718688','Beskriv idéen til arrangementet, hvad der skal ske, hvad der gør det særligt, og om noget skal koordineres','Describe the event idea, what will happen, what makes it special, and any coordination needs','textarea'],
    ['entry.1224255946','Arrangørnavn til programmet','Organiser name for the programme','text',true],
  ];
  const venueFields=[
    [venueField,'Sted','Venue','text',true],
    [addressField,'Adresse','Address','text',true],
  ];
  const field=([name,da,en,type,required,autoComplete],disabled=false)=><label key={name} data-fn-reveal hidden={disabled} style={disabled?{display:'none'}:undefined}>{localized(lang,da,en)}{required&&!disabled?' *':''}
    {type==='textarea'?<textarea {...fieldProps(name)} name={name} rows={4} required={required} maxLength={fieldLimits[name]}/>:<input {...fieldProps(name)} name={name} type={type} required={required&&!disabled} disabled={disabled} maxLength={fieldLimits[name]} autoComplete={autoComplete}/>}
    {fieldError(name)}
  </label>;
  const choice=(id,da,en)=> <label data-fn-reveal>{localized(lang,da,en)} *<select {...fieldProps('entry.'+id)} name={'entry.'+id} required defaultValue=""><option value="">{localized(lang,'Vælg','Choose')}</option><option value="Ja">{localized(lang,'Ja','Yes')}</option><option value="Nej">{localized(lang,'Nej','No')}</option></select>{fieldError('entry.'+id)}</label>;
  if(status==='success')return <div className="fn-form festival-registration" role="status"><FocusMessage as="h2">{localized(lang,'Tak for din tilmelding!','Thank you for registering!')}</FocusMessage><p>{localized(lang,'Din tilmelding er modtaget.','Your registration has been received.')}</p>{receiptFailed&&<p>{localized(lang,'Vi kunne ikke sende en kopi via e-mail. Din tilmelding er stadig gemt.','We could not send your email copy, but your registration is saved.')}</p>}<button type="button" className="fn-button" onClick={()=>{reset();setDate('');setReceiptFailed(false);setNeedsVenue(false);}}>{localized(lang,'Tilmeld et andet arrangement','Register another event')}</button></div>;
  return <form className="fn-form festival-registration" method="post" noValidate={sheetEnabled} onChange={clear} action={sheetEnabled?'/api/registration':googleForm+'/formResponse'} onSubmit={submit}>
    <h2 data-fn-reveal="heading">{localized(lang,'Tilmeld dit arrangement','Register your event')}</h2>
    {errorSummary}
    {fields.map(item=>field(item))}
    {sheetEnabled ? <div data-fn-reveal>
      <label className="fn-form-checkbox">
        <input type="checkbox" name={venueRequestField} value="true" checked={needsVenue} aria-describedby={venueHintId}
          onChange={event=>{setNeedsVenue(event.target.checked);if(event.target.checked)clearFields(venueField,addressField);}}/>
        {localized(lang,'Jeg mangler et sted til mit arrangement','I need a venue')}
      </label>
      <small id={venueHintId}>{localized(lang,'Du kan sende din idé uden en adresse. Vi hjælper med at finde et sted.','You can send your idea without an address. We can help you find a venue.')}</small>
    </div> : <p data-fn-reveal>{localized(lang,'Mangler du et sted? Skriv til','Need a venue? Email')} <a href="mailto:kontakt@48timerfestival.dk">kontakt@48timerfestival.dk</a>.</p>}
    {venueFields.map(item=>field(item,sheetEnabled&&needsVenue))}
    <label data-fn-reveal>{localized(lang,'Dag og tid for arrangementet','Event date and time')} ({formatDates(dates,lang)})
      <input {...fieldProps("eventDateTime")} name={sheetEnabled ? "eventDateTime" : undefined} type="datetime-local" value={sheetEnabled ? undefined : date} onChange={sheetEnabled ? undefined : event=>setDate(event.target.value)}/>
      {fieldError('eventDateTime')}
    </label>
    {!sheetEnabled&&['year','month','day','hour','minute'].map((part,index)=><input type="hidden" key={part} name={'entry.851811512_'+part} value={parts[index]??''} disabled={!date}/>)}
    {choice(529466372,'Er arrangementet egnet til børn og familier?','Is the event suitable for children and families?')}
    {field(['entry.1284428325','Telefon','Phone','tel',true,'tel'])}
    {choice(1699270401,'Kræves der tilmelding?','Is advance registration required?')}
    {field(['entry.2136359849','Link til Facebook-event','Facebook event link','url'])}
    <label className="fn-form-checkbox" data-fn-reveal><input type="checkbox" name="emailReceipt" value="true"/>{localized(lang,'Send mig en kopi af mine svar','Send me a copy of my responses')}</label>
    {sheetEnabled&&<label className="fn-sr-only" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>}
    <button className="fn-button" data-fn-reveal type="submit" disabled={status==='sending'}>{status==='sending'?localized(lang,'Sender…','Sending…'):localized(lang,'Send tilmelding','Submit registration')}</button>
    {status==='error'&&<FocusMessage role="alert">{localized(lang,'Tilmeldingen kunne ikke bekræftes. Prøv igen – dine svar er bevaret.','Registration could not be confirmed. Please try again; your answers are preserved.')}</FocusMessage>}
    {status==='rate'&&<FocusMessage role="alert">{localized(lang,'Vent lidt, før du prøver igen.','Please wait a little before trying again.')}</FocusMessage>}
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
  const { validate, clear, fieldProps, fieldError, errorSummary } = useFieldValidation(lang);
  function submit(event) {
    event.preventDefault();
    if (preview || !sheetEnabled || !selected.length || !validate(event.currentTarget)) return;
    void send(event.currentTarget, { language: lang, route, teams: selected });
  }
  if(status==='success')return <div className="fn-form fn-volunteer-form" role="status"><FocusMessage as="h2">{localized(lang,'Tak for din tilmelding!','Thank you for signing up!')}</FocusMessage><p>{localized(lang,'Din frivilligtilmelding er modtaget.','Your volunteer application has been received.')}</p><button type="button" className="fn-button" onClick={()=>{reset();setSelected([defaultTeam]);}}>{localized(lang,'Send en ny tilmelding','Submit another application')}</button></div>;
  return <form className="fn-form fn-volunteer-form" action="/api/volunteer-form" method="post" noValidate={sheetEnabled} onChange={clear} onSubmit={submit}>
    {errorSummary}
    <label data-fn-reveal>{localized(lang,'Navn','Name')} *<input {...fieldProps("name")} name="name" autoComplete="name" required maxLength={250}/>{fieldError("name")}</label>
    <label data-fn-reveal>{localized(lang,'E-mailadresse','Email address')} *<input {...fieldProps("email")} name="email" type="email" autoComplete="email" required maxLength={254}/>{fieldError("email")}</label>
    <label data-fn-reveal>{localized(lang,'Telefonnummer','Phone number')} *<input {...fieldProps("phone")} name="phone" type="tel" autoComplete="tel" required maxLength={80}/>{fieldError("phone")}</label>
    <fieldset className="fn-form-teams" data-fn-reveal><legend>Team *</legend>{teams.map(([value,da,en])=><label key={value}><input type="checkbox" checked={selected.includes(value)} onChange={event=>setSelected(previous=>event.target.checked?[...previous,value]:previous.filter(item=>item!==value))}/>{localized(lang,da,en)}</label>)}</fieldset>
    <label data-fn-reveal>{localized(lang,'Besked','Message')} *<textarea {...fieldProps("message")} name="message" rows={5} required maxLength={4000}/>{fieldError("message")}</label>
    <label className="fn-sr-only" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <button className="fn-button" data-fn-reveal type="submit" disabled={!sheetEnabled||preview||!selected.length||status==='sending'}>{status==='sending'?localized(lang,'Sender…','Sending…'):localized(lang,'Indsend','Submit')}</button>
    {!sheetEnabled&&!preview&&<p role="status">{localized(lang,'Tilmeldingen er midlertidigt utilgængelig. Kontakt festivalen på kontakt@48timerfestival.dk.','Registration is temporarily unavailable. Contact the festival at kontakt@48timerfestival.dk.')}</p>}
    {status==='error'&&<FocusMessage role="alert">{localized(lang,'Tilmeldingen kunne ikke bekræftes. Prøv igen – dine svar er bevaret.','Your application could not be confirmed. Please try again; your answers are preserved.')}</FocusMessage>}
    {status==='rate'&&<FocusMessage role="alert">{localized(lang,'Vent lidt, før du prøver igen.','Please wait a little before trying again.')}</FocusMessage>}
  </form>;
}
