export const venueField = 'entry.1438864623';
export const addressField = 'entry.1945692771';
export const venueRequestField = 'needsVenue';
// Stored in the existing Venue column so staff can filter requests without a sheet migration.
export const venueRequestLabel = 'Needs venue';
export const isVenueRequest = value => String(value ?? '').trim().toLowerCase() === venueRequestLabel.toLowerCase();

export const SHEET_FIELDS=[
  ['emailAddress','email',254,true],
  ['entry.1571165280','eventName',250,true],
  ['entry.277525198','programmeDescription',650,false],
  ['entry.61718688','eventIdea',4000,false],
  ['entry.1224255946','organiser',250,true],
  [venueField,'venue',250,true],
  [addressField,'address',350,true],
  ['entry.1284428325','phone',80,true],
  ['entry.2136359849','facebook',500,false],
];
export function registrationConfig(env=process.env){
  const secret=env.FESTIVAL_REGISTRATION_SECRET??'';
  try{
    const url=new URL(env.FESTIVAL_REGISTRATION_URL??'');
    if(url.protocol==='https:'&&url.hostname==='script.google.com'&&/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname)&&secret.length>=32)return {url:url.href,secret};
  }catch{}
  return null;
}
export function normalizeRegistration(input){
  if(!input||typeof input!=='object'||!input.fields||typeof input.id!=='string'||!/^[a-f0-9-]{36}$/i.test(input.id)||!['da','en'].includes(input.language)||input.website)return null;
  const f=input.fields,values={id:input.id,language:input.language};
  const needsVenue=f[venueRequestField]==='true';
  if(f[venueRequestField]!==undefined&&!needsVenue)return null;
  for(const [name,key,max,required] of SHEET_FIELDS){
    if(needsVenue&&(name===venueField||name===addressField))continue;
    const value=f[name]??'';
    if(typeof value!=='string'||value.length>max||(required&&!value.trim()))return null;
    values[key]=value.trim();
  }
  if(needsVenue){values.venue=venueRequestLabel;values.address='';}
  else if(isVenueRequest(values.venue))return null;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))return null;
  if(values.facebook){try{if(!['http:','https:'].includes(new URL(values.facebook).protocol))return null;}catch{return null;}}
  for(const [name,key] of [['entry.529466372','familyFriendly'],['entry.1699270401','registrationRequired']]){
    if(!['Ja','Nej'].includes(f[name]))return null;values[key]=f[name];
  }
  const date=f.eventDateTime??input.date??'';
  if(typeof date!=='string'||(date&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)))return null;
  if(date){const d=new Date(date+'Z');if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,16)!==date)return null;}
  values.eventDateTime=date;values.emailReceipt=f.emailReceipt==='true';
  return values;
}
