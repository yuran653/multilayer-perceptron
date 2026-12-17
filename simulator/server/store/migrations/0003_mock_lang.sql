-- M5: the language a mock-defense session serves its questions and follow-ups in.
ALTER TABLE mock_sessions ADD COLUMN lang TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'th'));
