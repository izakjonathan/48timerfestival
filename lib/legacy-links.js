// Resolve the festival's historical domain locally before Next.js routes or the media archive handle links.
export function localFestivalHref(href){
  if(typeof href!=='string')return href;
  let value=href;
  if(/^https?:\/\/(?:www\.)?48timerfestival\.dk(?:[/?#]|$)/i.test(value)){
    try{const url=new URL(value);value=url.pathname+url.search+url.hash;}catch{return href;}
  }
  if(value.startsWith('/wp-content/uploads/'))return '/festival-assets'+value;
  return value;
}
