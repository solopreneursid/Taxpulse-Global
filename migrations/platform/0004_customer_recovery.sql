CREATE TABLE enrollment_budget(id INTEGER PRIMARY KEY CHECK(id=1),admitted INTEGER NOT NULL CHECK(admitted BETWEEN 0 AND 100));
INSERT INTO enrollment_budget VALUES(1,0);
CREATE TABLE customer_recovery(account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,recovery_digest TEXT NOT NULL UNIQUE CHECK(length(recovery_digest)=64),access_digest TEXT NOT NULL CHECK(length(access_digest)=64),access_expires INTEGER NOT NULL,recovery_expires INTEGER NOT NULL,generation INTEGER NOT NULL DEFAULT 1 CHECK(generation>=1),consent_version TEXT NOT NULL CHECK(consent_version='synthetic-pilot-v1'),created_at INTEGER NOT NULL DEFAULT(unixepoch()));
CREATE TRIGGER customer_enrollment_cap BEFORE INSERT ON customer_recovery BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM accounts WHERE id=NEW.account_id AND role='member' AND disabled=0) THEN RAISE(ABORT,'member only') END;
 UPDATE enrollment_budget SET admitted=admitted+1 WHERE id=1 AND admitted<100;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'enrollment cap') END;
END;
CREATE TRIGGER customer_rotate BEFORE UPDATE ON customer_recovery BEGIN
 SELECT CASE WHEN NEW.account_id<>OLD.account_id OR NEW.generation<>OLD.generation+1 OR NEW.recovery_digest=OLD.recovery_digest OR NEW.access_digest=OLD.access_digest OR NOT EXISTS(SELECT 1 FROM accounts WHERE id=OLD.account_id AND role='member' AND disabled=0) THEN RAISE(ABORT,'invalid rotation') END;
 UPDATE access_tokens SET revoked_at=unixepoch() WHERE account_id=OLD.account_id AND revoked_at IS NULL;
 DELETE FROM sessions WHERE account_id=OLD.account_id;
 INSERT INTO access_tokens(digest,account_id,expires_at) VALUES(NEW.access_digest,OLD.account_id,NEW.access_expires);
END;
