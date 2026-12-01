import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {validatePilot,summarizePilot} from "../public/pilot.mjs";
const [mode,...args]=process.argv.slice(2);
const db=process.env.TAXPULSE_D1_ID;
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const token=process.env.CLOUDFLARE_API_TOKEN;
const expected="acf0298b-5842-4de1-bbdb-ec5f91088bfd";
function hash(id){return createHash("sha256").update(id.toLowerCase()).digest("hex")}
async function readRecords(paths){if(!paths.length||paths.length>500)throw Error("Provide 1–500 consented response files.");const rows=[];for(const p of paths){const b=await readFile(p);if(b.length>2048)throw Error("Response exceeds size limit.");rows.push(validatePilot(JSON.parse(b.toString("utf8"))))}summarizePilot(rows);return rows;}
async function query(sql,params=[]){if(db!==expected||!account||!token)throw Error("Private D1 credentials and exact study database ID required.");const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(account)+"/d1/database/"+db+"/query",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(15000)});const data=await response.json();if(!response.ok||!data.success||!data.result?.[0]?.success)throw Error("D1 operation failed; inspect private operator logs.");return data.result[0].results}
const purge=()=>query("DELETE FROM pilot_responses WHERE received_day < date('now','-59 days')");
async function main(){
 if(mode==="validate"){console.log(JSON.stringify({rows:summarizePilot(await readRecords(args))},null,2));return;}
 if(mode==="import"){const rows=await readRecords(args);await purge();let added=0;for(const row of rows){const params=[hash(row.id),row.market,row.experiment,row.price,row.intent,row.usefulness,row.frequency];const old=await query("SELECT price,intent,usefulness,frequency FROM pilot_responses WHERE subject=? AND market=? AND experiment=?",params.slice(0,3));if(old.length){if(JSON.stringify([old[0].price,old[0].intent,old[0].usefulness,old[0].frequency])!==JSON.stringify(params.slice(3)))throw Error("Conflicting stored record; stop and review. Earlier successful inserts remain committed.");continue;}await query("INSERT INTO pilot_responses(subject,market,experiment,price,intent,usefulness,frequency) VALUES(?,?,?,?,?,?,?)",params);added++;}console.log(JSON.stringify({imported:added,submitted:rows.length}));return;}
 if(mode==="report"){await purge();console.log(JSON.stringify({source:"consented volunteer responses; not visitor cohorts",rows:await query("SELECT market,experiment,price,COUNT(*) responses,SUM(intent='yes') yes,SUM(intent='maybe') maybe,SUM(intent='no') no,SUM(usefulness='useful') useful,SUM(frequency IN ('monthly','quarterly','annual')) repeat FROM pilot_responses GROUP BY market,experiment,price ORDER BY market,experiment")},null,2));return;}
 if(mode==="erase"){if(args.length!==1||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(args[0]))throw Error("Provide the participant response UUID.");await query("DELETE FROM pilot_responses WHERE subject=?",[hash(args[0])]);console.log("Deletion completed.");return;}
 if(mode==="purge"){await purge();console.log("Retention cleanup completed.");return;}
 throw Error("Use validate, import, report, erase or purge.");
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
