import test from "node:test";
import assert from "node:assert/strict";
import {compareCaptured} from "../verification/stage2-source-check.mjs";
test("Spanish VAT extracts named HTML entity and rejects conflicting rates",()=>{
 const sentence=rate=>"<p>El tipo general de IVA (Impuesto sobre el Valor A&ntilde;adido) es el "+rate+"%.</p>";
 assert.equal(compareCaptured("ES-VAT",Buffer.from(sentence(21))).status,"reference-parameters-matched");
 assert.throws(()=>compareCaptured("ES-VAT",Buffer.from(sentence(21)+sentence(22))),/conflicting/);
 assert.equal(compareCaptured("ES-VAT",Buffer.from(sentence(22))).status,"parameter-discrepancy");
});
test("Australian company rates accept encoded date punctuation but require the right period",()=>{
 const table="<table><tr><th>Company</th><th>Rate</th></tr><tr><td>Base rate entities</td><td>25</td></tr><tr><td>Otherwise</td><td>30</td></tr></table>";
 assert.equal(compareCaptured("AU-CT-2025",Buffer.from("<h2>2025&ndash;26 tax rates</h2>"+table)).status,"reference-parameters-matched");
 assert.throws(()=>compareCaptured("AU-CT-2025",Buffer.from("<h2>2024&ndash;25 tax rates</h2>"+table)),/period mismatch/);
});
