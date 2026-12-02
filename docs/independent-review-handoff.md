# Independent release assessment — open, not approved
Scope: England 2026–27 only. Statutory reviewer must be an appropriately qualified independent UK tax/payroll practitioner. Security reviewer must be independent of implementation. No attestations or keys enrolled; no commercial release.

## Review inputs
- Exact candidate commit and CI merge SHA; full test logs and failing cases.
- Statutory sources registry, original evidence artifact, manifest and document SHA-256 values; run archive verification against that commit's registry.
- HMRC PAYE routines v24.0 and current official payroll test dataset. Verify standard allowance/free-pay, cumulative and noncumulative rates, rounding, refund limits, regional codes and irregular payroll cases. Current implementation only supports restricted flat codes; reject broader claims.
- Regulation 100 and current NIC guidance. Independently derive ordinary annual maximum cases and special cases. Do not interpret internally derived fixtures as official payroll dataset acceptance.
- Threat model: owner/member authorization, session fixation and expiry, CSRF, credential storage, recovery replay and concurrency, rate limits, admission abuse, scenario access, deletion, backups and privacy. Test the real hosted runtime with synthetic data only.
- Recovery: independently stored encrypted complete database export, restore and integrity test; establish authorized destination and independent key custody.

## Evidence storage decision
Proposal: dedicated private Cloudflare R2 bucket for public statutory documents only, content-addressed objects, manifest per capture, lock approved retention prefix for a defined period or indefinitely. Bucket locks are administrator-configurable and not independent proof of immutable custody. No personal data, recovery keys or customer records in this archive. Approve retention, storage cost envelope and operator scope before provisioning. Separate off-provider encrypted backup destination and key custody must be approved. Current GitHub evidence artifact is temporary.

## Acceptance procedure
Record finding, severity, source, affected scope, remediation, independent retest and explicit approved scope. Reviewer and publisher use separately enrolled keys; sign exact code/evidence/test-result digests after review, never before. No self-attestation. An eligible signed manifest is not activation. Unresolved findings or unsupported cases block release.
