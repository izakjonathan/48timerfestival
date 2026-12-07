import test from 'node:test';
import assert from 'node:assert/strict';
import {addressField,venueField,venueRequestField,venueRequestLabel,registrationConfig,normalizeRegistration} from '../lib/registration.js';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const secret='s'.repeat(48),url='https://script.google.com/macros/s/TEST_ID/exec';
const fields={'emailAddress':'test@example.com','entry.1571165280':'Test event','entry.277525198':'Programme detail','entry.61718688':'Idea','entry.1224255946':'Organiser','entry.1438864623':'Venue','entry.1945692771':'Address','entry.1284428325':'+4512345678','entry.2136359849':'https://facebook.com/events/example','entry.529466372':'Ja','entry.1699270401':'Nej',emailReceipt:'true'};
const input={id:'00000000-0000-4000-8000-000000000001',language:'en',date:'2027-05-14T19:00',fields};
test('registration stays disabled until a valid Google web-app endpoint and secret are configured',()=>{
 assert.equal(registrationConfig({}),null);
 assert.equal(registrationConfig({FESTIVAL_REGISTRATION_URL:'https://example.com/exec',FESTIVAL_REGISTRATION_SECRET:secret}),null);
 assert.deepEqual(registrationConfig({FESTIVAL_REGISTRATION_URL:url,FESTIVAL_REGISTRATION_SECRET:secret}),{url,secret});
});
test('all original registration fields map to sheet columns and validation preserves Danish choices',()=>{
 const r=normalizeRegistration(input);assert.equal(r.email,fields.emailAddress);assert.equal(r.eventName,fields['entry.1571165280']);
 assert.equal(r.phone,'+4512345678');assert.equal(r.familyFriendly,'Ja');assert.equal(r.registrationRequired,'Nej');assert.equal(r.eventDateTime,input.date);assert.equal(r.emailReceipt,true);
 assert.equal(normalizeRegistration({...input,website:'spam'}),null);
 assert.equal(normalizeRegistration({...input,date:'2027-02-31T12:00'}),null);
 assert.equal(normalizeRegistration({...input,date:undefined,fields:{...fields,eventDateTime:'2027-05-15T20:30'}}).eventDateTime,'2027-05-15T20:30');
 assert.equal(normalizeRegistration({...input,fields:{...fields,eventDateTime:''}}).eventDateTime,'');
 assert.equal(normalizeRegistration({...input,fields:{...fields,eventDateTime:'2027-02-31T12:00'}}),null);
 assert.equal(normalizeRegistration({...input,fields:{...fields,'entry.277525198':'a'.repeat(651)}}),null);
 assert.equal(normalizeRegistration({...input,fields:{...fields,emailAddress:'bad'}}),null);
 assert.equal(normalizeRegistration({...input,fields:{...fields,'entry.1699270401':'Maybe'}}),null);
});
test('Apps Script source parses, verifies secret before accessing sheet and protects against formulas',()=>{
 const source=readFileSync(new URL('../integrations/48timers-registration.gs',import.meta.url),'utf8');
 const context={ContentService:{MimeType:{JSON:'json'},createTextOutput(text){return {text,setMimeType(){return this;}};}},PropertiesService:{getScriptProperties(){return {getProperty:()=>secret};}}};
 const script=new Script(source+'\n;({doPost,text_})');const api=script.runInNewContext(context);
 assert.equal(JSON.parse(api.doPost({postData:{contents:JSON.stringify({secret:'wrong'})}}).text).error,'unauthorized');
 assert.equal(api.text_('=SUM(A1:A2)'),"'=SUM(A1:A2)");assert.equal(api.text_('+4512345678'),"'+4512345678");
});

test('shared form transport preserves payload and receipt contracts and bounds streamed requests', async t => {
  const {submitToSheet} = await import('../lib/sheet-submission.js');
  const {normalizeVolunteer} = await import('../lib/volunteer.js');
  const previous = registrationConfig();
  const previousEnv = [process.env.FESTIVAL_REGISTRATION_URL, process.env.FESTIVAL_REGISTRATION_SECRET];
  process.env.FESTIVAL_REGISTRATION_URL = url;
  process.env.FESTIVAL_REGISTRATION_SECRET = secret;
  t.after(() => {
    for (const [index, name] of ['FESTIVAL_REGISTRATION_URL', 'FESTIVAL_REGISTRATION_SECRET'].entries()) {
      if (previousEnv[index] === undefined) delete process.env[name];
      else process.env[name] = previousEnv[index];
    }
    assert.deepEqual(registrationConfig(), previous);
  });

  const destination = 'https://festival.example';
  const request = (body, options = {}) => new Request(destination + '/api/registration', {
    method: 'POST',
    headers: { origin: destination, 'Content-Type': 'application/json; charset=utf-8' },
    body,
    ...options,
  });
  const calls = [];
  let upstream = {ok: true, receiptSent: true};
  t.mock.method(globalThis, 'fetch', async (endpoint, config) => {
    calls.push({ endpoint, ...JSON.parse(config.body) });
    return Response.json(upstream);
  });

  assert.equal((await submitToSheet(request('{'), normalizeRegistration, 'registration')).status, 400);
  const oversized = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(10001));
      controller.enqueue(new Uint8Array(10000));
      controller.close();
    },
  });
  assert.equal((await submitToSheet(request(oversized, {duplex: 'half'}), normalizeRegistration, 'registration')).status, 413);
  assert.equal((await submitToSheet(request(JSON.stringify({...input, id: {toString: null}})), normalizeRegistration, 'registration')).status, 400);
  assert.equal(calls.length, 0);

  const event = await submitToSheet(request(JSON.stringify({...input,date:undefined,fields:{...fields,eventDateTime:input.date}})), normalizeRegistration, 'registration');
  assert.deepEqual(await event.json(), {ok: true, receiptSent: true});
  assert.equal(calls[0].endpoint, url);
  assert.equal(calls[0].registration.email, fields.emailAddress);
  assert.equal(calls[0].registration.eventDateTime, input.date);
  assert.equal(calls[0].secret, secret);
  assert.match(calls[0].rateKey, /^[0-9a-f]{64}$/);

  const volunteerInput = {id: input.id, language: 'en', route: '/en/bliv-frivillig/fotograf-team/',
    teams: ['Fotograf-team'], fields: {name: 'Test', email: 'test@example.com', phone: '12345678', message: 'Test'}};
  const volunteer = await submitToSheet(request(JSON.stringify(volunteerInput)), normalizeVolunteer, 'volunteer');
  assert.deepEqual(await volunteer.json(), {ok: true});
  assert.equal(calls[1].kind, 'volunteer');
  assert.equal(calls[1].volunteer.name, 'Test');
  upstream = {ok: false, error: 'rate_limit'};
  assert.equal((await submitToSheet(request(JSON.stringify(input)), normalizeRegistration, 'registration')).status, 429);
});

test('both languages accept a venue request but confirmed sites still need venue and address',()=>{
  const { [venueField]: venue, [addressField]: address, ...withoutVenue }=fields;
  for(const language of ['da','en']){
    assert.equal(normalizeRegistration({...input,language,fields:withoutVenue}),null);
    assert.equal(normalizeRegistration({...input,language,fields:{...fields,[addressField]:' '}}),null);
    assert.equal(normalizeRegistration({...input,language,fields:{...fields,[venueRequestField]:'false'}}),null);
    assert.equal(normalizeRegistration({...input,language,fields:{...fields,[venueField]:'Needs Venue'}}),null);
    const requested=normalizeRegistration({...input,language,fields:{...withoutVenue,[venueRequestField]:'true'}});
    assert.equal(requested.venue,venueRequestLabel);
    assert.equal(requested.address,'');
    assert.equal(requested.eventDateTime,input.date);
    const stale=normalizeRegistration({...input,language,fields:{...fields,[venueRequestField]:'true'}});
    assert.deepEqual(stale,requested);
    const confirmed=normalizeRegistration({...input,language});
    assert.equal(confirmed.venue,venue);
    assert.equal(confirmed.address,address);
  }
});

test('the existing Apps Script writes venue requests to column H with a blank address and deduplicates retries',()=>{
  const source=readFileSync(new URL('../integrations/48timers-registration.gs',import.meta.url),'utf8');
  const rows=[];
  const sheet={
    getLastRow:()=>1+rows.length,
    getRange(row,column,height,width){
      return {
        createTextFinder(value){return {matchEntireCell(){return this;},findNext(){
          const index=rows.findIndex(candidate=>candidate[0]===value);
          return index===-1?null:{getRow:()=>index+2};
        }};},
        getValue:()=>rows[row-2][column-1],
        setValues([values]){assert.equal(column,1);assert.equal(width,17);assert.equal(row,rows.length+2);rows.push(values);},
      };
    },
  };
  const cache=new Map();
  const context={
    ContentService:{MimeType:{JSON:'json'},createTextOutput(text){return {text,setMimeType(){return this;}};}},
    PropertiesService:{getScriptProperties(){return {getProperty:key=>key==='FESTIVAL_REGISTRATION_SECRET'?secret:'synthetic-sheet'};}},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    SpreadsheetApp:{openById:id=>{assert.equal(id,'synthetic-sheet');return {getSheetByName:()=>sheet};},flush(){}},
    CacheService:{getScriptCache:()=>({get:key=>cache.get(key),put:(key,value)=>cache.set(key,value)})},
  };
  const {doPost}=new Script(source+'\n;({doPost})').runInNewContext(context);
  const post=registration=>JSON.parse(doPost({postData:{contents:JSON.stringify({secret,rateKey:'test',registration})}}).text);
  for(const [index,language] of ['da','en'].entries()){
    const data=normalizeRegistration({...input,id:'00000000-0000-4000-8000-00000000001'+index,language,
      fields:{...fields,[venueRequestField]:'true',emailReceipt:'false'}});
    assert.deepEqual(post(data),{ok:true,receiptSent:false});
    assert.deepEqual(post(data),{ok:true,receiptSent:false});
    assert.equal(rows[index][7],venueRequestLabel);
    assert.equal(rows[index][8],'');
    assert.equal(rows[index][9],input.date);
    assert.equal(rows[index][15],language);
  }
  assert.equal(rows.length,2);
});
