# Independent statutory review and publication

This is an operator procedure, not an attestation. No real signers are enrolled by this repository. All rebuilt calculators remain development previews.

## Review evidence

Download the artifact from the daily source observation run. Verify its commit, run identifier and origin in GitHub Actions. Review the original official evidence, reference cases, effective dates, exceptions, and calculation scope. The readiness report identifies candidates for review, not confirmed statutory completeness. A captured page is not a verified rule. A qualified reviewer must independently establish that every material statutory parameter and limitation is supported by current official evidence, and reject incomplete or conflicting evidence.

Two distinct people are required by the existing release policy: an independent statutory reviewer, and a publisher authorized by the owner. Each generates and controls their own Ed25519 key on their own secure device. Do not share private keys, place them in GitHub, paste them into ChatGPT, or use ephemeral test keys for real approval. Enroll public JWKs only after verifying identity, role, key ownership, expiry, and revocation status through a separate trusted channel. The owner must authorize enrollment; an assistant cannot act as an independent reviewer.

## Scope-level review

Use the exact rebuilt commit and original evidence artifact. The existing `scopeManifest` function in `scripts/rebuild-readiness.mjs` constructs the signed manifest from the scope row, version and expiry. `signedPayload` in `public/platform/statutory-review-gate.mjs` defines the exact bytes for each role and key identifier. Each signer must check the scope and all fingerprints before signing. Signatures are base64url-encoded Ed25519 signatures. Use `qualifyScope` to verify both signatures against the independently enrolled public-key map and trusted sequence floor. The verifier returns eligibility for controlled release review only, not automatic activation.

The release gate intentionally fails closed for invalid, missing, expired, revoked or non-independent signatures. An unresolved source, incorrect period or incomplete coverage is not a reason to bypass it. Production publishing and key enrollment remain blocked until the owner and genuine reviewer establish trust and the release path is qualified. Keep the preview clearly labeled, noindex and unchanged until then.

## Scheduled monitoring

The main-branch daily audit observes official public sources, preserves original evidence and produces read-only reports. The daily schedule does not publish any rule. Failed statutory acquisition or verification remains an actionable failure. The build is pinned to an explicit commit. Update that pin only after relevant regression tests have passed. CI artifacts expire after 30 days and are not independent durable evidence storage.
