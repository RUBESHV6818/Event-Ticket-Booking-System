# 08 – Security and reliability

## Security review
Review authentication, authorization, validation, password storage, token handling, secrets management, CORS, error responses, and common web risks such as injection and cross-site scripting. Explain realistic impact and mitigations. Avoid broad changes without identifying their effect.

## Error handling
Review database failures, invalid input, missing records, and unexpected exceptions. Ensure production responses do not expose secrets, stack traces, or internal details.

## Booking failure consistency
Inspect failures while reserving seats, creating bookings, cancelling bookings, and restoring seats. Describe operation order and failure outcomes. Distinguish atomic single-document updates from multi-document transactions and compensating actions.
