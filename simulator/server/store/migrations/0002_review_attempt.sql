-- M3: the attempt that last set a review and the box before it, so regrading that attempt
-- (self-grade, or in M4 a per-point override) reschedules from the same starting box.
ALTER TABLE reviews ADD COLUMN attempt_id INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reviews ADD COLUMN prev_box INTEGER NOT NULL DEFAULT 1 CHECK (prev_box BETWEEN 1 AND 5);
