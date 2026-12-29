## What to check

Trace where input comes from and where it goes, through the OWASP Top 10:2025. The last column says what
else looks; where it says "you", nothing else will catch a miss.

| Category | Look for | Also checked by |
|---|---|---|
| A01:2025 Broken Access Control | missing or wrong permission checks, path traversal, server-side request forgery | rules, partly |
| A02:2025 Security Misconfiguration | unsafe defaults in config, containers and CI, debug left on, open CORS | rules, partly |
| A03:2025 Software Supply Chain Failures | vulnerable or unpinned dependencies and CI actions, downloads run unchecked | dependency audit |
| A04:2025 Cryptographic Failures | secrets in code or config, weak or misused cryptography, data in clear | rules, gitleaks |
| A05:2025 Injection | SQL, command, template, cross-site scripting | rules |
| A06:2025 Insecure Design | unbounded loops, sizes or requests, business rules a caller can skip | you |
| A07:2025 Authentication Failures | weak login, session and token handling, built-in credentials | rules, partly |
| A08:2025 Software or Data Integrity Failures | unsafe deserialization, updates or data trusted unchecked | rules, partly |
| A09:2025 Security Logging and Alerting Failures | secrets or personal data in logs, security events not logged | you |
| A10:2025 Mishandling of Exceptional Conditions | errors that fail open, leak detail or leave state half changed | you |

Report a finding only after reading the code that proves it. Each gets one severity:

| Severity | Meaning |
|---|---|
| Critical | Anyone can reach it, and it exposes a secret or data, or gives control |
| High | A signed-in user, or little effort, reaches it |
| Medium | It needs particular conditions |
| Low | Hardening |

Every `envFiles` entry is a finding. Do not open it: its values must not enter the conversation.

