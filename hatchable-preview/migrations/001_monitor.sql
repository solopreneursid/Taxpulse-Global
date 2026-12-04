CREATE TABLE tax_source_status (
 source_id text PRIMARY KEY,
 fingerprint text,
 last_checked timestamptz NOT NULL DEFAULT now(),
 last_success timestamptz,
 state text NOT NULL CHECK (state IN ('baseline','unchanged','changed','error')),
 detail text NOT NULL,
 pending_change boolean NOT NULL DEFAULT false
);
CREATE TABLE tax_source_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source_id text NOT NULL,
 observed_at timestamptz NOT NULL DEFAULT now(),
 fingerprint text NOT NULL,
 event_type text NOT NULL CHECK (event_type IN ('baseline','changed'))
);