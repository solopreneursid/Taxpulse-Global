CREATE TABLE tax_source_status (
 source_id TEXT PRIMARY KEY,
 fingerprint TEXT,
 last_checked TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_success TEXT,
 state TEXT NOT NULL CHECK(state IN ('baseline','unchanged','changed','error')),
 detail TEXT NOT NULL,
 pending_change INTEGER NOT NULL DEFAULT 0 CHECK(pending_change IN (0,1))
);
CREATE TABLE tax_source_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 source_id TEXT NOT NULL,
 observed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 fingerprint TEXT NOT NULL,
 event_type TEXT NOT NULL CHECK(event_type IN ('baseline','changed'))
);
CREATE INDEX tax_source_events_source_time ON tax_source_events(source_id,observed_at);