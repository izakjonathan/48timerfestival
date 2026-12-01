import test from 'node:test';
import assert from 'node:assert/strict';
import {registrationConfig,normalizeRegistration} from '../lib/registration.js';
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
