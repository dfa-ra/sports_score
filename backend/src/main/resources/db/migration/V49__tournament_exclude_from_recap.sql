ALTER TABLE tournaments
    ADD COLUMN exclude_from_recap BOOLEAN NOT NULL DEFAULT FALSE;
