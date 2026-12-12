# TaxPulse Global workspace

All countries is the default. Country view narrows the dashboard counts, organizations, obligation list, Close Rollover organization choices and accountant handoff. Handoff preview, print and CSV export use the same filtered records. Changing Country view does not move or modify a record. The preference is stored in this browser; JSON backup and restore always cover the full workspace.

Any organization can be tracked. Choose a listed country or **Other jurisdiction** and give it a label. Older backups can still use a free-text jurisdiction; recognized labels are grouped for display without rewriting them. Country codes are optional on the existing v1 backup schema. A code and an optional regional label may coexist on an organization.

## Country packs versus the shared workspace

- **Shared:** organizations, work queues, manually confirmed due dates, readiness and handoff, rollover, generic reconciliation, payout tools, and review replay. These do not require or assume a tax system, currency, or country-specific deadlines. Generic file tools keep their own inputs when Country view changes.
- **Local:** file layout, amount and status vocabulary, reviewer checklist prompts, supported territory, currency and official sources. A checklist adds review prompts only; it does not set dates, assert required evidence under law, or erase existing checklist items. A California-only workflow is not nationwide US coverage; its checklist is offered only when California is explicitly named on the organization.
- A tracked country is not automatically a supported tax workflow. The private-preview workflows do not calculate tax liability or connect to or file with authorities. Local professional review with authorized redacted exports is still required.

## Add a market

1. Register its display name, stable code, recognized labels, regional limits, concise review checklist and sources in `app/country-packs.mjs`. Existing pack kinds support comparing declared report totals, comparing platform statuses, or comparing marketplace sales evidence. Existing kinds use declarative metadata for the workspace route, currency, supported report boxes, optional scope fields and delivery region.
2. Add a fictional file pair in `app/country-sample.mjs` and include the expected exceptions in `tests/country-review.test.mjs`. For a new document format or a new comparison kind, write a separate adapter/test rather than adding local tax assumptions to the workspace.
3. Verify selection, cross-country exclusion and scoped handoff. Add independently checked redacted examples before qualifying the market for customer use. Do not assume another market's evidence fields, reporting calendar, or legal rules apply.
4. Keep shared records and backups backward compatible; maintain access controls and the local-only file boundary. The existing India GST workflow is one specialized adapter using the same navigation catalog and workspace context, not a default.

Run `npm run test:readiness` and `npm run build:readiness` to validate the isolated preview.
