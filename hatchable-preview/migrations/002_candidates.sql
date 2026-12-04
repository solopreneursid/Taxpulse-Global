CREATE TABLE tax_candidates (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 observed_at timestamptz NOT NULL DEFAULT now(),
 rule_id text NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('corroborated','blocked')),
 evidence text NOT NULL
);