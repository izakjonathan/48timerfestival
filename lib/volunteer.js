export const VOLUNTEER_TEAMS=['PR & Kommunikation','Fotograf-team','Event-team','Teknikservice'];
export function normalizeVolunteer(input){
  if(!input||typeof input!=='object'||!input.fields||input.website||typeof input.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.id)||!['da','en'].includes(input.language))return null;
  if(typeof input.route!=='string'||!/^\/(?:en\/)?bliv-frivillig\/(?:fotograf-team|pr-kommunikation|teknikservice)\/$/.test(input.route)||(input.route.startsWith('/en/')!==(input.language==='en')))return null;
  if(!Array.isArray(input.teams)||input.teams.length<1||input.teams.length>4||new Set(input.teams).size!==input.teams.length||input.teams.some(team=>!VOLUNTEER_TEAMS.includes(team)))return null;
  const values={id:input.id,language:input.language,route:input.route,teams:[...input.teams]};
  for(const [key,max] of [['name',250],['email',254],['phone',80],['message',4000]]){
    const value=input.fields[key];
    if(typeof value!=='string'||!value.trim()||value.length>max)return null;
    values[key]=value.trim();
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))return null;
  return values;
}
