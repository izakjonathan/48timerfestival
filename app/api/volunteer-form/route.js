import {createHmac} from 'node:crypto';
import {registrationConfig} from '../../../lib/registration.js';
import {normalizeVolunteer} from '../../../lib/volunteer.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request){
  const cfg=registrationConfig();
  if(!cfg)return json({error:'not_configured'},503);
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return json({error:'invalid_origin'},403);
  if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'invalid_request'},415);
  if(Number(request.headers.get('content-length'))>20000)return json({error:'invalid_request'},413);
  let input;
  try{const raw=await request.text();if(raw.length>20000)return json({error:'invalid_request'},413);input=JSON.parse(raw);}
  catch{return json({error:'invalid_request'},400);}
  const values=normalizeVolunteer(input);
  if(!values)return json({error:'invalid_fields'},400);
  try{
    const ip=request.headers.get('x-vercel-forwarded-for')??request.headers.get('x-forwarded-for')?.split(',')[0]??'unknown';
    const rateKey=createHmac('sha256',cfg.secret).update(ip).digest('hex');
    const result=await fetch(cfg.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:cfg.secret,rateKey,kind:'volunteer',volunteer:values}),cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(!result.ok)return json({error:'unavailable'},502);
    const receipt=await result.json();
    if(!receipt.ok)return json({error:receipt.error==='rate_limit'?'rate_limit':'unavailable'},receipt.error==='rate_limit'?429:502);
    return json({ok:true});
  }catch{return json({error:'unavailable'},502);}
}
