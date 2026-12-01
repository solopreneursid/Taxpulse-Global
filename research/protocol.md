# Stage 1 validation protocol

## Hypotheses
- Career: comparing after-tax job offers is a useful acquisition workflow.
- Reserve: people with multiple incomes need a repeatable reserve planning workflow.
- Mobility: moving abroad creates a sufficiently valuable savings decision.

Test IN, US, GB in parallel; self-selected market is not verified residence. No winner is preselected.
Recruit comparable traffic via permission-based community outreach, search pages and interviews. Record source, spend, geography, time window, and aggregate qualified landing visits externally without importing personal financial data. Use nine targeted entry URLs: /?market=IN&experiment=career, reserve or mobility; repeat for US and GB. Rotate campaign allocation evenly and log exposures. Unqualified root traffic defaults to career but requires explicit market selection, so treat it separately in external recruitment records; in-app switching remains self-selected. Do not interpret it as a randomized experiment.

## Proposed decision gates (hypotheses, not established industry benchmarks)
For each market/proposition cell: aim for at least 100 consenting distinct browser IDs with a view, 30 completed workflows, and 20 answered price-intent prompts. Compare completion proportion, yes intent among respondents, and seven-day return among eligible mature cohorts (returned_7d divided by eligible_7d). Repeat use is not mandatory for episodic career/mobility. Obtain 10 interviews per shortlisted segment and at least five credible price-specific commitments or payment tests before a commercial decision. No payment collection in this prototype. Track channel cost per qualified visitor and support/regulatory burden. If insufficient data, mark inconclusive. If competing cells have unequal recruitment or wide uncertainty, repeat before selecting. Freeze protocol before recruitment. Record negative findings and confidence limitations.

## Outstanding research
Search-volume measurement, competitor pricing and user-review synthesis, interview transcripts (consented and redacted), price tests and acquisition costs are not collected yet. Desk evidence establishes problem plausibility and competition only. Do not label the prototype statutory tax software.

## Data dictionary
Event: view, complete, intent. Subject: SHA-256 of random browser UUID, not a person count. Market: self-selection. Intent: yes/maybe/no, latest choice per cohort. UTC day. Events deduplicated per subject, market, experiment, event and day. Completion and intent require prior events. Report includes consented views, completions, seven-day return counts and latest price intent; no financial inputs. Browser identifiers expire locally after 60 days. Retention job deletes older event dates daily. Opt-out stops collection; separate deletion control requests removal of current identifier. No cross-device tracking. Bot traffic, shared browsers, cleared storage and nonconsent bias metrics; validate against recruitment records. Do not publish small-cell metrics publicly.
