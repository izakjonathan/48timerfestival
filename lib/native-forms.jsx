'use client';
import React, { useEffect, useState, useRef } from 'react';
import { localized } from './native-chrome.jsx';
import {formatDates} from './festival-dates.js';

const googleForm = 'https://docs.google.com/forms/d/e/1FAIpQLSesX0h6Yt-ntVELaqKKa_OOcK7HpeObnViNx4nepZL5zpsruw';

export function EventRegistration({lang,dates,sheetEnabled=false}) {
  const [date,setDate] = useState('');
  const [status,setStatus]=useState('idle');
  const [receiptFailed,setReceiptFailed]=useState(false);
  const submissionId=useRef(null);
  const sending=useRef(false);
  async function submit(event){
    if(!sheetEnabled)return;
    event.preventDefault();
    if(sending.current||status==='success')return;
    sending.current=true;setStatus('sending');
    const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
    submissionId.current??=crypto.randomUUID();
    try{
      const response=await fetch('/api/registration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:submissionId.current,language:lang,date,fields,website:fields.website||''})});
      const result=await response.json();
      if(!response.ok||!result.ok){setStatus(result.error==='rate_limit'?'rate':'error');return;}
      setReceiptFailed(fields.emailReceipt==='true'&&!result.receiptSent);
      setStatus('success');
    }catch{setStatus('error');}
    finally{sending.current=false;}
  }

  const parts=date.split(/[-T:]/);
  const fields=[
    ['emailAddress','E-mailadresse','Email address','email',true,undefined,'email'],
    ['entry.1571165280','Arrangementets navn','Event name','text',true],
    ['entry.277525198','Tekst til festivalprogrammet (maks. 650 tegn inklusive mellemrum)','Programme description (up to 650 characters including spaces)','textarea',false,650],
    ['entry.61718688','Beskriv idéen til arrangementet, hvad der skal ske, hvad der gør det særligt, og om noget skal koordineres','Describe the event idea, what will happen, what makes it special, and any coordination needs','textarea'],
    ['entry.1224255946','Arrangørnavn til programmet','Organiser name for the programme','text',true],
    ['entry.1438864623','Sted','Venue','text',true],
    ['entry.1945692771','Adresse','Address','text',true],
  ];
  const field=([name,da,en,type,required,max,autoComplete])=><label key={name} data-fn-reveal>{localized(lang,da,en)}{required?' *':''}
    {type==='textarea'?<textarea name={name} rows={4} required={required} maxLength={max}/>:<input name={name} type={type} required={required} autoComplete={autoComplete}/>}
  </label>;
  const choice=(id,da,en)=> <label data-fn-reveal>{localized(lang,da,en)} *<select name={'entry.'+id} required defaultValue=""><option value="">{localized(lang,'Vælg','Choose')}</option><option value="Ja">{localized(lang,'Ja','Yes')}</option><option value="Nej">{localized(lang,'Nej','No')}</option></select></label>;
  if(status==='success')return <div className="fn-form festival-registration" role="status"><h2>{localized(lang,'Tak for din tilmelding!','Thank you for registering!')}</h2><p>{localized(lang,'Din tilmelding er modtaget.','Your registration has been received.')}</p>{receiptFailed&&<p>{localized(lang,'Vi kunne ikke sende en kopi via e-mail. Din tilmelding er stadig gemt.','We could not send your email copy, but your registration is saved.')}</p>}<button type="button" className="fn-button" onClick={()=>{submissionId.current=null;setDate('');setStatus('idle');setReceiptFailed(false);}}>{localized(lang,'Tilmeld et andet arrangement','Register another event')}</button></div>;
  return <form className="fn-form festival-registration" method="post" action={sheetEnabled?'/api/registration':googleForm+'/formResponse'} onSubmit={submit}>
    <h2 data-fn-reveal="heading">{localized(lang,'Tilmeld dit arrangement','Register your event')}</h2>
    {fields.map(field)}
    <label data-fn-reveal>{localized(lang,'Dag og tid for arrangementet','Event date and time')} ({formatDates(dates,lang)})
      <input type="datetime-local" value={date} onInput={event=>setDate(event.currentTarget.value)} onChange={event=>setDate(event.target.value)}/>
    </label>
    {['year','month','day','hour','minute'].map((part,index)=><input type="hidden" key={part} name={'entry.851811512_'+part} value={parts[index]??''} disabled={!date}/>)}
    {choice(529466372,'Er arrangementet egnet til børn og familier?','Is the event suitable for children and families?')}
    {field(['entry.1284428325','Telefon','Phone','tel',true,undefined,'tel'])}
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

export function VolunteerRegistration({lang,route}) {
  const [challenge,setChallenge]=useState(null);
  const [failed,setFailed]=useState(false);
  const defaultTeam=teams.find(team=>team[3]&&route.includes('/'+team[3]+'/'))?.[0]??teams[0][0];
  const [selected,setSelected]=useState([defaultTeam]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch('/api/volunteer-form?path='+encodeURIComponent(route),{signal:abort.signal,cache:'no-store'})
      .then(response=>{if(!response.ok)throw Error();return response.json();})
      .then(setChallenge).catch(()=>{if(!abort.signal.aborted)setFailed(true);});
    return ()=>abort.abort();
  },[route]);
  const original='https://www.48timerfestival.dk'+route;
  return <form className="fn-form fn-volunteer-form" action={challenge?.action??original} method="post">
    <label data-fn-reveal>{localized(lang,'Navn','Name')} *<input name="et_pb_contact_navn_0" autoComplete="name" required/></label>
    <label data-fn-reveal>{localized(lang,'E-mailadresse','Email address')} *<input name="et_pb_contact_email_0" type="email" autoComplete="email" required/></label>
    <label data-fn-reveal>{localized(lang,'Telefonnummer','Phone number')} *<input name="et_pb_contact_telefonnummer_0" type="tel" autoComplete="tel" required/></label>
    <fieldset className="fn-form-teams" data-fn-reveal><legend>Team *</legend>{teams.map(([value,da,en])=><label key={value}><input type="checkbox" checked={selected.includes(value)} onChange={event=>setSelected(previous=>event.target.checked?[...previous,value]:previous.filter(item=>item!==value))}/>{localized(lang,da,en)}</label>)}</fieldset>
    <input type="hidden" name="et_pb_contact_team_0" value={selected.join(', ')}/>
    <label data-fn-reveal>{localized(lang,'Besked','Message')} *<textarea name="et_pb_contact_besked_0" rows={5} required/></label>
    {challenge ? <>
      {Object.entries(challenge.hidden).map(([name,value])=><input key={name} type="hidden" name={name} value={value}/>)}
      {challenge.question && <label>{localized(lang,'Kontrolspørgsmål','Verification question')}: {challenge.question} = ?<input name="et_pb_contact_captcha_0" inputMode="numeric" autoComplete="off" required/></label>}
    </> : <p role="status">{failed?localized(lang,'Tilmeldingsformularen kunne ikke indlæses. Brug det oprindelige link nedenfor.','The registration form could not be loaded. Use the original form link below.'):localized(lang,'Indlæser tilmeldingsformular…','Loading registration form…')}</p>}
    <button className="fn-button" data-fn-reveal type="submit" name="et_builder_submit_button" disabled={!challenge||!selected.length}>{localized(lang,'Indsend','Submit')}</button>
    <a className="fn-text-link" href={original}>{localized(lang,'Åbn den oprindelige tilmeldingsformular','Open the original registration form')}</a>
  </form>;
}
