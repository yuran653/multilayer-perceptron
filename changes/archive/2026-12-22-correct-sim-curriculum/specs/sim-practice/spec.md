# Delta: sim-practice

## MODIFIED

### R-sim-practice-04: Spaced repetition

Index: spaced repetition, review, due, Leitner, removed item

Answered items come back for review on a schedule.

- **R-sim-practice-04.a** WHEN an item is answered correctly THEN it moves up one box (1 to 5, at most 5) and is due after 1, 2, 4, 8 or 16 days for boxes 1 to 5; WHEN wrong or partial THEN it returns to box 1.
- **R-sim-practice-04.b** WHEN the review list is requested THEN it contains exactly the user's items whose due time has passed, and the route shows a due count per topic.
- **R-sim-practice-04.c** WHEN the user's grade and the LLM grade of an answer differ THEN the schedule uses the user's grade; WHEN only the LLM graded THEN it uses the LLM's result.
- **R-sim-practice-04.d** WHEN the database holds review or progress rows for an item or topic that the content no longer has THEN the review list and the route leave them out, and every other row works as before.

### R-sim-practice-07: Mock defense

Index: mock defense, oral defense, evaluator, follow-up

A full-width screen asks stored mock-defense questions like a corrector.

- **R-sim-practice-07.a** WHEN a mock defense runs THEN every question shown is a stored mock-defense prompt.
- **R-sim-practice-07.b** WHEN an answer misses rubric points THEN at most one follow-up is asked for that question, built from the first missed point of its stored rubric.
- **R-sim-practice-07.c** WHEN the mock-defense screen opens THEN it states that the questions are estimates, not checked against the official 42 evaluation scale.
- **R-sim-practice-07.d** WHEN a session holds an answer to a question that the content no longer has THEN that answer is ignored: the session continues, and a grade never applies to it.
