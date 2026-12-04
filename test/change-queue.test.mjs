import test from "node:test";
import assert from "node:assert/strict";
import {buildChangeQueue} from "../src/statutory/change-queue.mjs";
const source="https://www.gov.uk/api/content/income-tax-rates",digest="a".repeat(64),at="2026-12-03T00:00:00Z";
test("observations never authorize publication",()=>{for(const [status,expected] of [["unchanged",null],["review-required","statutory-review-required"],["baseline-observation","baseline-review-required"],["unavailable","source-unavailable"]]){const q=buildChangeQueue([{source,status,digest}],at);assert.equal(q.activation,false);if(expected){assert.equal(q.items[0].status,expected);assert.equal(q.items[0].activation,false);}else assert.equal(q.items.length,0);}});
test("reject untrusted, duplicate or malformed evidence",()=>{const row={source,status:"review-required",digest};for(const rows of [[row,row],[{...row,source:"https://example.com/api/content/tax"}],[{...row,digest:"bad"}],[{...row,status:"approved"}]])assert.throws(()=>buildChangeQueue(rows,at));});
