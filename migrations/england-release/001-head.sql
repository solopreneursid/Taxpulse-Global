CREATE TABLE IF NOT EXISTS england_income_release_head (
 id INTEGER PRIMARY KEY CHECK(id=1), sequence INTEGER NOT NULL CHECK(sequence>=0), digest TEXT, envelope TEXT,
 CHECK((sequence=0 AND digest IS NULL AND envelope IS NULL) OR (sequence>0 AND length(digest)=64 AND envelope IS NOT NULL))
);
INSERT OR IGNORE INTO england_income_release_head VALUES(1,0,NULL,NULL);
