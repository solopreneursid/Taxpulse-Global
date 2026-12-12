// Only the allowlisted public app bytes generated at build time reach this
// Worker. The Sites platform owns identity and protects the site upstream.
export function servePilot(request,assets,policy,release){
 const url=new URL(request.url);
 const out=new Headers(policy);
 out.set('Cache-Control','private, no-store');
 out.set('X-TaxPulse-Build',release);
 const respond=(body,status,type)=>{
   out.set('Content-Type',type);
   return new Response(request.method==='HEAD'?null:body,{status,headers:out});
 };
 // The app does not submit client records, ingest request bodies, fetch
 // dependencies, emit logs or retain request data.
 if(request.method!=='GET'&&request.method!=='HEAD'){
   out.set('Allow','GET, HEAD');
   return respond('Method not allowed. TaxPulse processes files in the browser.',405,'text/plain; charset=utf-8');
 }
 if(url.pathname==='/healthz')return respond(JSON.stringify({ok:true,release,mode:'private-pilot'}),200,'application/json; charset=utf-8');
 const slug=url.pathname==='/'?'/index.html':url.pathname;
 const asset=Object.hasOwn(assets,slug)?assets[slug]:null;
 if(!asset)return respond('Not found',404,'text/plain; charset=utf-8');
 return respond(asset.text,200,asset.type);
}
