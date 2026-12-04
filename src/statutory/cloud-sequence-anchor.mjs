import {DurableObject} from "cloudflare:workers";
import {validateHead} from "./cloud-publication.mjs";
export class EnglandReleaseAnchor extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;ctx.blockConcurrencyWhile(async()=>{this.sql.exec("CREATE TABLE IF NOT EXISTS england_release_anchor (id INTEGER PRIMARY KEY CHECK(id=1),sequence INTEGER NOT NULL CHECK(sequence>=0),digest TEXT); INSERT OR IGNORE INTO england_release_anchor VALUES(1,0,NULL)");});}
 getState(){const r=this.sql.exec("SELECT sequence,digest FROM england_release_anchor WHERE id=1").one();return validateHead({sequence:r.sequence,digest:r.digest});}
 reserve(expected,next){validateHead(expected);validateHead(next);if(next.sequence<=expected.sequence)throw Error("Sequence must advance");const rows=this.sql.exec("UPDATE england_release_anchor SET sequence=?,digest=? WHERE id=1 AND sequence=? AND digest IS ? RETURNING sequence",next.sequence,next.digest,expected.sequence,expected.digest).toArray();return rows.length===1;}
}
