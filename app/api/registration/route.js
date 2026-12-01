import {createHmac} from 'node:crypto';
import {normalizeRegistration,registrationConfig} from '../../../lib/registration.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request){
  const cfg=registrationConfig();
  if(!cfg)return json({error:'not_configured'},503);
  // Public form: only accept same-origin JSON requests, with a tightly bounded body.
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return json({error:'invalid_origin'},403);
  if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'invalid_request'},415);
  try{
    if(Number(request.headers.get('content-length'))>20000)return json({error:'invalid_request'},413);
    const raw=await request.text();if(raw.length>20000)return json({error:'invalid_request'},413);
    const values=normalizeRegistration(JSON.parse(raw));if(!values)return json({error:'invalid_fields'},400);
    const ip=request.headers.get('x-vercel-forwarded-for')??request.headers.get('x-forwarded-for')?.split(',')[0]??'unknown';
    const rateKey=createHmac('sha256',cfg.secret).update(ip).digest('hex');
    const result=await fetch(cfg.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:cfg.secret,rateKey,registration:values}),cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(!result.ok)return json({error:'unavailable'},502);
    const receipt=await result.json();
    if(!receipt.ok)return json({error:receipt.error==='rate_limit'?'rate_limit':'unavailable'},receipt.error==='rate_limit'?429:502);
    return json({ok:true,receiptSent:receipt.receiptSent===true});
  }catch{return json({error:'unavailable'},502);}
}
