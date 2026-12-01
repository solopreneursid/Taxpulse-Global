CREATE TABLE pilot_responses (
 subject TEXT NOT NULL CHECK(length(subject)=64),
 market TEXT NOT NULL CHECK(market IN ('IN','US','GB')),
 experiment TEXT NOT NULL CHECK(experiment IN ('career','reserve','mobility')),
 price INTEGER NOT NULL CHECK(price=CASE market WHEN 'IN' THEN CASE experiment WHEN 'career' THEN 199 WHEN 'reserve' THEN 299 ELSE 499 END WHEN 'US' THEN CASE experiment WHEN 'career' THEN 5 WHEN 'reserve' THEN 9 ELSE 15 END ELSE CASE experiment WHEN 'career' THEN 4 WHEN 'reserve' THEN 7 ELSE 12 END END),
 intent TEXT NOT NULL CHECK(intent IN ('yes','maybe','no')),
 usefulness TEXT NOT NULL CHECK(usefulness IN ('useful','partial','not-useful')),
 frequency TEXT NOT NULL CHECK(frequency IN ('one-time','monthly','quarterly','annual','unsure')),
 received_day TEXT NOT NULL DEFAULT (date('now')),
 PRIMARY KEY(subject,market,experiment)
);
CREATE INDEX pilot_received_day ON pilot_responses(received_day);
CREATE TABLE study_limits (id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), accepted INTEGER NOT NULL CHECK(accepted BETWEEN 0 AND 100000));
INSERT INTO study_limits VALUES(1,0,0);
CREATE TRIGGER events_admission BEFORE INSERT ON events BEGIN
 SELECT CASE WHEN (SELECT enabled FROM study_limits WHERE id=1) IS NOT 1 THEN RAISE(ABORT,'study disabled') END;
 UPDATE study_limits SET accepted=accepted+1 WHERE id=1 AND accepted<100000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'study lifetime write budget exhausted') END;
END;
CREATE TRIGGER pilot_capacity BEFORE INSERT ON pilot_responses WHEN (SELECT COUNT(*) FROM pilot_responses)>=10000 BEGIN SELECT RAISE(ABORT,'pilot record limit'); END;
