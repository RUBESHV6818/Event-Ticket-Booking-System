# 05 – Testing and TDD

## Test plan
Create a test plan from the assessment. Group tests by unit, integration, authentication/authorization, event management, booking, cancellation, concurrency, and failure handling. Include database-state assertions.

## TDD for a requirement
First write a test that demonstrates the missing or incorrect behaviour and run it to confirm it fails for the expected reason. Then implement the smallest change that makes it pass. Refactor only while tests remain green. Report red, green, and refactor steps honestly.

## Test database safety
Review test database configuration and cleanup safety. Ensure tests cannot silently connect to or clear development/production data. Require a dedicated test URI and verify its database name differs from the application database before destructive setup.

## Coverage
Run available tests and coverage commands. Report exact counts and coverage from the current run. Distinguish tests actually run from historical results and explain anything blocked by unavailable services.
