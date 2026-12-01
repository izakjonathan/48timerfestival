import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {normalizeVolunteer,VOLUNTEER_TEAMS} from '../lib/volunteer.js';
import {localFestivalHref} from '../lib/legacy-links.js';
const input={id:'00000000-0000-4000-8000-000000000001',language:'en',route:'/en/bliv-frivillig/fotograf-team/',teams:[VOLUNTEER_TEAMS[1],VOLUNTEER_TEAMS[2]],fields:{name:'TEST Volunteer',email:'test@example.com',phone:'+4512345678',message:'Synthetic test'}};
test('native form validates fields, routes, language, teams and honeypot',()=>{
 const values=normalizeVolunteer(input);assert.equal(values.name,'TEST Volunteer');assert.equal(values.phone,'+4512345678');assert.deepEqual(values.teams,input.teams);
 for(const invalid of [{...input,website:'spam'},{...input,language:'da'},{...input,route:'/en/program/'},{...input,teams:[]},{...input,teams:['Unknown']},{...input,teams:[input.teams[0],input.teams[0]]},{...input,fields:{...input.fields,email:'bad'}},{...input,fields:{...input.fields,message:'x'.repeat(4001)} }])assert.equal(normalizeVolunteer(invalid),null);
});
test('historical festival links stay local and external services are preserved',()=>{
 assert.equal(localFestivalHref('https://48timerfestival.dk'),'/');
 assert.equal(localFestivalHref('https://www.48timerfestival.dk/en/galleri/?a=1#test'),'/en/galleri/?a=1#test');
 assert.equal(localFestivalHref('https://www.48timerfestival.dk/wp-content/uploads/2024/04/48-Logo-Sort.png'),'/festival-assets/wp-content/uploads/2024/04/48-Logo-Sort.png');
 assert.equal(localFestivalHref('/wp-content/uploads/example.png'),'/festival-assets/wp-content/uploads/example.png');
 assert.equal(localFestivalHref('https://www.facebook.com/48TimerFestival/'),'https://www.facebook.com/48TimerFestival/');
});
test('Apps Script volunteer branch saves separately, validates, authenticates and deduplicates',()=>{
 const rows=[],sheets=new Map(),values=new Map(),secret='s'.repeat(48);
 function makeSheet(){return {getLastRow:()=>rows.length,setFrozenRows(){},setColumnWidths(){},setColumnWidth(){},getRange(row,col,r,c){const cell={setValues(v){rows[row-1]=v[0];return cell;},setFontWeight(){return cell;},setBackground(){return cell;},setFontColor(){return cell;},setNumberFormat(){return cell;},getValues(){return [rows[row-1]??[]];},createTextFinder(id){return {matchEntireCell(){return this;},findNext(){return rows.some(r=>r[0]===id)?{}:null;}};}};return cell;}}}
 const ss={getSheetByName:name=>sheets.get(name),insertSheet:name=>{const sheet=makeSheet();sheets.set(name,sheet);return sheet;}};
 const context={ContentService:{MimeType:{JSON:'json'},createTextOutput(text){return {text,setMimeType(){return this;}};}},PropertiesService:{getScriptProperties(){return {getProperty:key=>key==='FESTIVAL_REGISTRATION_SECRET'?secret:'sheet-id'}}},SpreadsheetApp:{openById:()=>ss,flush(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},CacheService:{getScriptCache:()=>({get:k=>values.get(k),put:(k,v)=>values.set(k,v)})},console};
 const source=readFileSync(new URL('../integrations/48timers-registration.gs',import.meta.url),'utf8');
 const api=new Script(source+'\n;({doPost})').runInNewContext(context);
 const send=(payload)=>JSON.parse(api.doPost({postData:{contents:JSON.stringify(payload)}}).text);
 const payload={secret,kind:'volunteer',rateKey:'test',volunteer:normalizeVolunteer(input)};
 assert.equal(send({...payload,secret:'wrong'}).error,'unauthorized');assert.equal(rows.length,0);
 assert.equal(send({...payload,volunteer:{...payload.volunteer,teams:[]}}).error,'invalid_request');
 assert.equal(send(payload).ok,true);assert.equal(rows.length,2);assert.ok(sheets.has('Volunteers'));assert.ok(!sheets.has('Registrations'));assert.equal(rows[1][2],input.fields.name);assert.equal(rows[1][4],"'"+input.fields.phone);assert.equal(rows[1][9],'New');
 assert.equal(send(payload).ok,true);assert.equal(rows.length,2);
});
