PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));
CREATE TABLE IF NOT EXISTS access_tokens(digest TEXT PRIMARY KEY CHECK(length(digest)=64), account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)));
CREATE TABLE IF NOT EXISTS entitlements(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), plan TEXT NOT NULL CHECK(plan IN ('professional','research')), valid_until INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)), evidence_ref TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS encrypted_workspaces(tenant_id TEXT PRIMARY KEY REFERENCES tenants(id), revision INTEGER NOT NULL CHECK(revision>=1), envelope TEXT NOT NULL CHECK(length(envelope)<=750000), updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS payment_events(event_id TEXT PRIMARY KEY, body_digest TEXT NOT NULL, kind TEXT NOT NULL, provider_payment_id TEXT, received_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS release_state(singleton INTEGER PRIMARY KEY CHECK(singleton=1), sequence INTEGER NOT NULL CHECK(sequence>=0), digest TEXT NOT NULL CHECK(length(digest)=64), state_json TEXT NOT NULL);
