const escape=v=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex","Referrer-Policy":"no-referrer"};
export async function founderConsole(req,db,principal){
 if(principal?.role!=="owner")return new Response("Forbidden",{status:403,headers});
 if(req.method!=="GET")return new Response("Method not allowed",{status:405,headers});
 const rows=(await db.prepare("SELECT kind,source,status,checked_at,error FROM source_observations ORDER BY kind,source LIMIT 50").all()).results;
 const cells=rows.map(r=>"<tr>"+[r.kind,r.source,r.status,r.checked_at,r.error].map(v=>"<td>"+escape(v)+"</td>").join("")+"</tr>").join("");
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TaxPulse Founder Console</title><main><h1>TaxPulse Founder Console</h1><p>Private operational preview. No statutory release is approved.</p><h2>Regulatory and market monitoring</h2><table><thead><tr><th>Kind</th><th>Source</th><th>Status</th><th>Checked</th><th>Error</th></tr></thead><tbody>'+cells+'</tbody></table><p>Absent observations are not proof of successful acquisition.</p><form method="post" action="/account/logout"><button>Sign out</button></form></main></html>',{headers});
}
