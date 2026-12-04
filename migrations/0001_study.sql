CREATE TABLE events (
 subject TEXT NOT NULL CHECK(length(subject)=64),
 market TEXT NOT NULL CHECK(market IN ('IN','US','GB')),
 experiment TEXT NOT NULL CHECK(experiment IN ('career','reserve','mobility')),
 event TEXT NOT NULL CHECK(event IN ('view','complete','intent')),
 day TEXT NOT NULL,
 intent TEXT CHECK(intent IN ('yes','maybe','no')),
 updated INTEGER NOT NULL,
 CHECK((event='intent' AND intent IS NOT NULL) OR (event<>'intent' AND intent IS NULL)),
 PRIMARY KEY(subject,market,experiment,event,day)
);
CREATE INDEX events_day ON events(day);
