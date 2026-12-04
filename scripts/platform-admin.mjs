import {randomBytes,randomUUID,createHash} from "node:crypto";
import {writeFile,unlink} from "node:fs/promises";
const [command,...args]=process.argv.slice(2);
const db="8667f711-ddea-498c-a9d1-e89a0662905b";
const account=process.env.CLOUDFLARE_ACCOUNT_ID,secret=process.env.CLOUDFLARE_API_TOKEN;
const digest=v=>createHash("sha256").update(v).digest("hex");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function query(body){if(!account||!secret||process.env.TAXPULSE_PLATFORM_D1_ID!==db)throw Error("Scoped credentials and exact private database ID required.");const r=await fetch("https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(account)+"/d1/database/"+db+"/query",{method:"POST",headers:{"Authorization":"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.result)||d.result.some(x=>!x.success))throw Error("Private database operation failed.");return d.result;}
async function main(){
 if(command==="create"){if(args.length!==1)throw Error("Provide a new private token-file path.");const id=randomUUID(),token=randomBytes(32).toString("base64url"),expires=Math.floor(Date.now()/1000)+86400;const file=args[0];await writeFile(file,JSON.stringify({account:id,token,expiresAt:expires},null,2),{flag:"wx",mode:0o600});try{await query({batch:[{sql:"INSERT INTO accounts(id,role) VALUES(?,'member')",params:[id]},{sql:"INSERT INTO access_tokens(digest,account_id,expires_at) VALUES(?,?,?)",params:[digest(token),id,expires]}]});}catch(e){await unlink(file);throw e}console.log("Created private test account "+id+"; token stored only in requested file, expires in 24 hours. Never commit the file.");return}
 if(command==="revoke"||command==="disable"){if(args.length!==1||!uuid.test(args[0]))throw Error("Valid account UUID required.");const id=args[0];await query({batch:[{sql:"UPDATE access_tokens SET revoked_at=unixepoch() WHERE account_id=? AND revoked_at IS NULL",params:[id]},...(command==="disable"?[{sql:"UPDATE accounts SET disabled=1 WHERE id=?",params:[id]}]:[])]});console.log("Account access revoked.");return}
 if(command==="counts"){const r=await query({sql:"SELECT (SELECT count(*) FROM accounts) accounts,(SELECT count(*) FROM access_tokens) tokens,(SELECT count(*) FROM scenarios) scenarios,(SELECT count(*) FROM evidence) evidence,(SELECT count(*) FROM rule_metadata) rules"});console.log(JSON.stringify(r[0].results[0]));return}
 throw Error("Use create <private file>, revoke <account UUID>, disable <account UUID>, or counts.");
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
