CREATE TABLE sessions(digest TEXT PRIMARY KEY CHECK(length(digest)=64),account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,token_digest TEXT NOT NULL REFERENCES access_tokens(digest) ON DELETE CASCADE,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TRIGGER session_limit BEFORE INSERT ON sessions WHEN (SELECT count(*) FROM sessions WHERE account_id=NEW.account_id)>=20 BEGIN SELECT RAISE(ABORT,'session limit'); END;
