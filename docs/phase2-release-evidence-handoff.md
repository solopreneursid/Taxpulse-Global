# Release blockers and evidence handoff — 2026-12-05

The audited 100-scope build matched all arithmetic references (421 core, 107 advanced). 75 ready for independent review, 25 blocked, zero production authorized; source audit 47450299466. The subsequent 101-scope build passed engineering CI 47450665569; ZIP digest c7d5fb69c26b3c7b78ef74145822b5bc072e204af73163d53e9909411cc0646e independently checked. No new statutory approval.

## Source recovery
- Italy national tax authority HTML requests failed. Official EU cross-checks: https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/index_en.htm ; https://eures.europa.eu/living-and-working/living-and-working-conditions-europe/living-and-working-conditions-italy_en ; https://publications.europa.eu/resource/cellar/6f9d0be8-5f63-11f1-9af0-01aa75ed71a1.0001.03/DOC_1 . These substantiate standard VAT and ordinary IRES parameters, not every applicability condition.
- Québec official pages returned 403 from the runner but are accessible to independent web research: https://www.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/ and https://www.revenuquebec.ca/en/businesses/source-deductions-and-employer-contributions/employers-principal-changes-for-2027/employers-principal-changes-for-2026-1/ . Do not evade access restrictions or turn a manual observation into a CI success.
- German federal statutes were unavailable during latest CI capture. Official section 12 UStG https://www.gesetze-im-internet.de/ustg_1980/__12.html remains accessible via independent public research. Preserve required statutory checks.
- India GST notification index https://www.gstcouncil.gov.in/cgst-rate-notification and CBIC input-credit rules https://cbic-gst.gov.in/input-tax-credit-rules.html are research starting points, not proof of a complete effective-dated tariff. Existing arithmetic remains caller-confirmed; no HSN/SAC code lookup presented as authoritative.

## Release
Existing two-role Ed25519 review gate needs actual independent reviewer and publisher attestations for exact code/evidence/test digests. Neither generated test keys nor an engineering review substitutes for real approval. No indexing or production activation until the applicable reviewed artifact is authorized. Billing unchanged; no new resource provisioned.
