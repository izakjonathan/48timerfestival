// Bind this Apps Script to the 48timers spreadsheet.
const SHEET_ID_PROPERTY = 'FESTIVAL_REGISTRATION_SHEET_ID';
const TAB = 'Registrations';
const SECRET_PROPERTY = 'FESTIVAL_REGISTRATION_SECRET';
const HEADERS = ['Submission ID','Received at','Email','Event name','Programme description','Event idea','Organiser','Venue','Address','Event date/time (Copenhagen)','Family friendly','Phone','Registration required','Facebook link','Email copy requested','Language','Receipt status'];

function setupRegistration() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(SECRET_PROPERTY)) props.setProperty(SECRET_PROPERTY, Utilities.getUuid()+Utilities.getUuid());
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if(!ss)throw new Error('Open Apps Script from the destination spreadsheet.');
  props.setProperty(SHEET_ID_PROPERTY,ss.getId());
  let sheet = ss.getSheetByName(TAB);
  if (!sheet) {
    sheet = ss.insertSheet(TAB);
    sheet.getRange(1,1,1,HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#222453').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('@');
    sheet.getRange('C:Q').setNumberFormat('@');
    sheet.getRange('B:B').setNumberFormat('dd.mm.yyyy hh:mm:ss');
    sheet.setColumnWidths(3, HEADERS.length-2, 170);
    sheet.setColumnWidths(5, 2, 320);
  } else if (sheet.getRange(1,1,1,HEADERS.length).getValues()[0].join('|') !== HEADERS.join('|')) {
    throw new Error('Existing Registrations tab has different columns. No data was changed.');
  }
  console.log('Setup complete. Copy the secret from Project Settings → Script properties, not from public source code.');
}

function response_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function equal_(a,b) {
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
function text_(value) {
  const s=String(value==null?'':value);
  return /^[\s]*[=+\-@]/.test(s)?"'"+s:s;
}
function doPost(e) {
  let payload;
  try {
    if(!e.postData||e.postData.contents.length>20000)return response_({ok:false,error:'invalid_request'});
    payload=JSON.parse(e.postData.contents);
  } catch(err){return response_({ok:false,error:'invalid_request'});}
  const secret=PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY);
  if(!secret||!equal_(payload.secret,secret))return response_({ok:false,error:'unauthorized'});
  if(payload.kind==='volunteer')return saveVolunteer_(payload,PropertiesService.getScriptProperties());
  const data=payload.registration;
  if(!data||!/^[a-f0-9-]{36}$/i.test(data.id||'')||!data.email||!data.eventName)return response_({ok:false,error:'invalid_request'});
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))return response_({ok:false,error:'busy'});
  try {
    const sheetId=PropertiesService.getScriptProperties().getProperty(SHEET_ID_PROPERTY);
    if(!sheetId)throw new Error('Run setupRegistration first.');
    const sheet=SpreadsheetApp.openById(sheetId).getSheetByName(TAB);
    if(!sheet)throw new Error('Run setupRegistration first.');
    const count=sheet.getLastRow()-1;
    const existing=count>0?sheet.getRange(2,1,count,1).createTextFinder(data.id).matchEntireCell(true).findNext():null;
    if(existing)return response_({ok:true,receiptSent:sheet.getRange(existing.getRow(),17).getValue()==='Sent'});
    const cache=CacheService.getScriptCache();
    const rateKey='registration:'+String(payload.rateKey||'').slice(0,64);
    const attempts=Number(cache.get(rateKey)||0);
    if(attempts>=8)return response_({ok:false,error:'rate_limit'});
    cache.put(rateKey,String(attempts+1),900);
    const row=[data.id,new Date(),data.email,data.eventName,data.programmeDescription,data.eventIdea,data.organiser,data.venue,data.address,data.eventDateTime,data.familyFriendly,data.phone,data.registrationRequired,data.facebook,data.emailReceipt?'Yes':'No',data.language,data.emailReceipt?'Pending':'Not requested'];
    const target=sheet.getLastRow()+1;
    sheet.getRange(target,1,1,row.length).setValues([row.map((v,i)=>i===1?v:text_(v))]);
    SpreadsheetApp.flush();
    let receiptSent=false;
    if(data.emailReceipt){
      try{
        const da=data.language==='da';
        const content=(da?'Tak for din tilmelding til 48TIMER Festival. Her er en kopi af dine svar:\n\n':'Thank you for registering for 48TIMER Festival. Here is a copy of your answers:\n\n')+
          HEADERS.slice(2,14).map((header,i)=>header+': '+String(row[i+2]||'')).join('\n\n');
        MailApp.sendEmail({to:data.email,subject:da?'48TIMER Festival – din tilmelding':'48TIMER Festival – your registration',body:content});
        sheet.getRange(target,17).setValue('Sent');
        receiptSent=true;
      }catch(err){sheet.getRange(target,17).setValue('Failed');}
    }
    return response_({ok:true,receiptSent:receiptSent});
  }catch(err){console.error(String(err));return response_({ok:false,error:'unavailable'});}
  finally{lock.releaseLock();}
}


// Native volunteer applications — separate from event registrations.
const VOLUNTEER_TAB = 'Volunteers';
const VOLUNTEER_HEADERS = ['Submission ID','Received at','Name','Email','Phone','Teams','Message','Language','Source page','Review status'];
const VOLUNTEER_TEAMS = ['PR & Kommunikation','Fotograf-team','Event-team','Teknikservice'];

function ensureVolunteerSheet_(ss) {
  let sheet = ss.getSheetByName(VOLUNTEER_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(VOLUNTEER_TAB);
    sheet.getRange(1,1,1,VOLUNTEER_HEADERS.length).setValues([VOLUNTEER_HEADERS]).setFontWeight('bold').setBackground('#222453').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('@');
    sheet.getRange('B:B').setNumberFormat('dd.mm.yyyy hh:mm:ss');
    sheet.getRange('C:J').setNumberFormat('@');
    sheet.setColumnWidths(3,8,180);
    sheet.setColumnWidth(7,360);
  } else if (sheet.getRange(1,1,1,VOLUNTEER_HEADERS.length).getValues()[0].join('|') !== VOLUNTEER_HEADERS.join('|')) {
    throw new Error('Existing Volunteers tab has different columns. No data was changed.');
  }
  return sheet;
}
function validVolunteer_(data) {
  if (!data || !/^[a-f0-9-]{36}$/i.test(data.id || '') || !['da','en'].includes(data.language)) return false;
  if (!/^\/(?:en\/)?bliv-frivillig\/(?:fotograf-team|pr-kommunikation|teknikservice)\/$/.test(data.route || '') || (data.route.startsWith('/en/') !== (data.language === 'en'))) return false;
  if (!Array.isArray(data.teams) || data.teams.length < 1 || data.teams.length > 4 || new Set(data.teams).size !== data.teams.length || data.teams.some(team => !VOLUNTEER_TEAMS.includes(team))) return false;
  for (const [key,max] of [['name',250],['email',254],['phone',80],['message',4000]]) {
    if (typeof data[key] !== 'string' || !data[key].trim() || data[key].length > max) return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
}
function saveVolunteer_(payload, props) {
  const data = payload.volunteer;
  if (!validVolunteer_(data)) return response_({ok:false,error:'invalid_request'});
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(10000)) return response_({ok:false,error:'busy'});
  try {
    const sheetId=props.getProperty(SHEET_ID_PROPERTY);
    if (!sheetId) throw new Error('Registration setup missing.');
    const sheet=ensureVolunteerSheet_(SpreadsheetApp.openById(sheetId));
    const count=sheet.getLastRow()-1;
    if (count>0 && sheet.getRange(2,1,count,1).createTextFinder(data.id).matchEntireCell(true).findNext()) return response_({ok:true});
    const cache=CacheService.getScriptCache();
    const rateKey='volunteer:'+String(payload.rateKey||'').slice(0,64);
    const attempts=Number(cache.get(rateKey)||0);
    if (attempts>=8) return response_({ok:false,error:'rate_limit'});
    cache.put(rateKey,String(attempts+1),900);
    const row=[data.id,new Date(),data.name,data.email,data.phone,data.teams.join(', '),data.message,data.language,data.route,'New'];
    sheet.getRange(sheet.getLastRow()+1,1,1,row.length).setValues([row.map((v,i)=>i===1?v:text_(v))]);
    SpreadsheetApp.flush();
    return response_({ok:true});
  } catch (err) {
    console.error('Volunteer submission could not be saved.');
    return response_({ok:false,error:'unavailable'});
  } finally { lock.releaseLock(); }
}
