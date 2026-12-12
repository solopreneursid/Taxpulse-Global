# TaxPulse Global example-only beta

The beta is a separate release, not a cutover of the current TaxPulse domain or the owner-only pilot. It has twelve runnable, clearly fictional cases for six countries plus common review workflows: Australia (BAS), France (invoice status), India (purchase register and statement revisions), UAE (VAT201), UK (VAT workpaper), United States (California, Texas, New York and Florida marketplace reconciliation, one state at a time), Review Replay and Payout Explainer. It calls the same comparison code as the private workspace. It does not enable real-file import, filing, tax advice, payment, a native provider connection, or an account/workspace store.

## Build and verify

1. From a source checkout, run `node --test readiness/tests/beta.test.mjs` and `npm test`.
2. Build using `node readiness/scripts/build-beta.mjs <new-output-directory> [separate-beta-site-manifest.json]`. Static browser assets are under `client` and the Cloudflare Worker ESM is under `server`. Never point the manifest at the real-data pilot Site. Retain the release digest.
3. Run every case in a browser, toggle the findings filter, open a downloaded sample report, and verify that choosing feedback answers creates a draft with the correct case. Check phone widths. Test the exact deployed candidate's headers and confirm POST and unlisted routes are unavailable.
4. Keep the candidate private until the founder confirms opening the **separate** example-only URL; leave the existing production and pilot URLs unchanged. Check signed-out access, make sure the release identifier matches, run a smoke review, and revert to private if these checks fail. The beta initially disallows search indexing. It adds no analytics, tracking, site database or paid service.

## Feedback and what happens next

Feedback opens the visitor's mail app with a draft for YorpHives' published studio inbox. The site does not submit or store answers. The sender chooses to send and sees a reminder not to include client/tax information, files or screenshots. No automatic replies, enrollments or outreach are triggered. Test and confirm the inbox receives mail before promoting the link.

For the first week after release or first ten usable responses, track the cases tried, repeated friction, missing file formats, and repeat-use intent using only aggregate or voluntarily shared non-sensitive feedback. Prioritize bugs that stop a review over new features. Avoid treating ratings as statutory validation or market proof; actively seek evidence users save time doing a real close. Separate requests for new countries from gaps in existing country workflows.

In parallel, continue the supervised redacted pilot under the existing [pilot protocol](PILOT-PROTOCOL.md). Gate each country independently: independently checked real cases, no incorrect automatic matches or lost rows, source traceability, and practical time savings, then a separate decision on whether to enable that workflow for real records.

## US state scope
California, Texas, New York and Florida are separate state review cases. We selected the latter three using the [BEA’s 2024 real state GDP ranking](https://apps.bea.gov/iTable/index.html?Area=XX&Drill=1&Major_Area=3&Rank=1&State=0&Statistic=1&TableId=512&Unit_Of_Measure=levels&Year=2024&appid=70&nRange=5&stepnum=40). Each example compares seller versus marketplace records for one destination state. It does not evaluate local rates and surtaxes, thresholds, registration, facilitator remittance, exemptions, or filing. Separate genuine-file validation remains necessary for each state before real record support.
