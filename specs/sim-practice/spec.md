# Capability: sim-practice

> Current behavior. Changed only by archiving a change or by `/compact-spec`.

## Purpose

The study simulator's quizzes, self-grading, spaced repetition, LLM grading with spend caps, and mock defense, used by a student to practice for the oral defense.

## Requirements

### R-sim-practice-01: Multiple-choice items are graded on the server

Index: quiz, MCQ, multiple choice, shuffle, answer key

Choices are shuffled by the server and graded by answer text; the client never sees an answer before submitting.

- **R-sim-practice-01.a** [verified] WHEN a topic is requested THEN the response contains no answer, explanation, model answer or rubric, and MCQ choices are in a server-shuffled order.
  Test: `simulator/server/httpapi/quiz_test.go::TestTopicPayloadHidesAnswers`
- **R-sim-practice-01.b** [verified] WHEN an MCQ answer is submitted THEN it is correct exactly when its text equals the stored answer, whatever order the choices were shown in, and the response then gives the expected answer and explanation.
  Test: `simulator/server/httpapi/quiz_test.go::TestMCQGradedByText`

### R-sim-practice-02: Numeric answers use a stated tolerance

Index: numeric answer, tolerance, rounding

A numeric answer is correct when it is within half a unit of the stored answer's last decimal.

- **R-sim-practice-02.a** [verified] WHEN the stored answer is -0.045 THEN -0.0454 and -0.0455 are correct and -0.0456 is wrong; WHEN it is 2.4 THEN 2.44 and 2.45 are correct and 2.46 is wrong (the bound is exact, not subject to float rounding).
  Test: `simulator/server/grading/numeric_test.go::TestNumericTolerance`
- **R-sim-practice-02.b** [verified] WHEN the submitted text is not a number THEN the response says "not a number" and no attempt is recorded.
  Test: `simulator/server/grading/numeric_test.go::TestNumericRejectsNonNumber`

### R-sim-practice-03: Self-grading of free-text answers

Index: free text, self-grade, reference answer

Without an LLM grade, the user compares their answer with the reference and records their own grade.

- **R-sim-practice-03.a** [verified] WHEN a free-text answer is submitted without LLM grading THEN an attempt id, the reference answer, its rubric and the explanation are returned, and the user's per-point self-grade is accepted as the result.
  Test: `simulator/server/httpapi/quiz_test.go::TestFreeTextSelfGrade`
- **R-sim-practice-03.b** [verified] WHEN rubric points are graded THEN all true gives correct, none true gives wrong, and anything else gives partial.
  Test: `simulator/server/grading/points_test.go::TestPointsToResult`
- **R-sim-practice-03.c** [verified] WHEN a free-text answer is longer than 4000 characters THEN it is rejected with the limit stated, nothing is stored and no spend is reserved.
  Test: `simulator/server/httpapi/quiz_test.go::TestFreeTextLengthCap`

### R-sim-practice-04: Spaced repetition

Index: spaced repetition, review, due, Leitner, removed item

Answered items come back for review on a schedule.

- **R-sim-practice-04.a** [verified] WHEN an item is answered correctly THEN it moves up one box (1 to 5, at most 5) and is due after 1, 2, 4, 8 or 16 days for boxes 1 to 5; WHEN wrong or partial THEN it returns to box 1.
  Test: `simulator/server/srs/srs_test.go::TestLeitnerSchedule`
- **R-sim-practice-04.b** [verified] WHEN the review list is requested THEN it contains exactly the user's items whose due time has passed, and the route shows a due count per topic.
  Test: `simulator/server/srs/srs_test.go::TestDueItems`
- **R-sim-practice-04.c** [verified] WHEN the user's grade and the LLM grade of an answer differ THEN the schedule uses the user's grade; WHEN only the LLM graded THEN it uses the LLM's result.
  Test: `simulator/server/srs/srs_test.go::TestScheduleUsesUserGrade`
- **R-sim-practice-04.d** [verified] WHEN the database holds review or progress rows for an item or topic that the content no longer has THEN the review list and the route leave them out, and every other row works as before.
  Test: `simulator/server/httpapi/srs_test.go::TestRemovedContentRowsIgnored`

### R-sim-practice-05: LLM grading is advisory and falls back to self-grading

Index: LLM grading, OpenRouter, fallback, prompt injection

Free-text answers are graded per rubric point by the pinned model; any failure falls back to self-grading.

- **R-sim-practice-05.a** [verified] WHEN an answer is sent for grading THEN the request names model `deepseek/deepseek-v4.1-flash-1214`, the provider object of ADR-0007 exactly, a low max_tokens, and carries only the question, reference answer, rubric and the answer as a JSON string field, with no user id, email or session data.
  Test: `simulator/server/llm/client_test.go::TestRequestShape`
- **R-sim-practice-05.b** [verified] WHEN the model's reply is not exactly one true/false per rubric point (extra text, wrong count, refusal), or the call errors, times out or is refused by a spend cap THEN the user gets self-grading with the reason shown.
  Test: `simulator/server/llm/client_test.go::TestFallbacks`
- **R-sim-practice-05.c** [verified] WHEN a user has not acknowledged that answers are sent to a third party THEN no answer is sent and the notice is shown first, once.
  Test: `simulator/server/httpapi/llm_test.go::TestNoticeRequiredBeforeLLM`
- **R-sim-practice-05.d** [verified] WHEN the user overrides any LLM rubric point of an attempt THEN both point lists are stored and the user's points decide the result.
  Test: `simulator/server/httpapi/llm_test.go::TestUserOverridesLLMGrade`
- **R-sim-practice-05.e** [verified] WHEN any API response or log line is produced THEN it does not contain the OpenRouter key.
  Test: `simulator/server/httpapi/llm_test.go::TestKeyNeverExposed`

### R-sim-practice-06: Daily spend caps

Index: spend cap, budget, cost, reservation

LLM spend is capped at $1 per user and $3 overall per UTC day (admin-editable), reserved at worst case before each call.

- **R-sim-practice-06.a** [verified] WHEN a call's worst-case cost added to the day's reserved or settled spend would exceed the user's or the global cap THEN no call is made and the user gets self-grading.
  Test: `simulator/server/llm/spend_test.go::TestReserveBeforeCall`
- **R-sim-practice-06.b** [verified] WHEN the reply reports a cost THEN the reservation is replaced by it; WHEN it does not THEN the reservation counts as spent.
  Test: `simulator/server/llm/spend_test.go::TestSettleToUsageCost`
- **R-sim-practice-06.c** [verified] WHEN many grading requests run at once THEN the day's reserved plus settled spend never exceeds either cap.
  Test: `simulator/server/llm/spend_test.go::TestConcurrentReservationsStayUnderCap`

### R-sim-practice-07: Mock defense

Index: mock defense, oral defense, evaluator, follow-up

A full-width screen asks stored mock-defense questions like a corrector.

- **R-sim-practice-07.a** [verified] WHEN a mock defense runs THEN every question shown is a stored mock-defense prompt.
  Test: `simulator/server/mock/mock_test.go::TestQuestionsOnlyFromStore`
- **R-sim-practice-07.b** [verified] WHEN an answer misses rubric points THEN at most one follow-up is asked for that question, built from the first missed point of its stored rubric.
  Test: `simulator/server/mock/mock_test.go::TestAtMostOneFollowUpFromRubric`
- **R-sim-practice-07.c** [verified] WHEN the mock-defense screen opens THEN it states that the questions are estimates, not checked against the official 42 evaluation scale.
  Test: `simulator/web/src/mock/MockDefense.test.tsx::shows unverified scale notice`
- **R-sim-practice-07.d** [verified] WHEN a session holds an answer to a question that the content no longer has THEN that answer is ignored: the session continues, and a grade never applies to it.
  Test: `simulator/server/mock/mock_test.go::TestRemovedQuestionIgnored`
