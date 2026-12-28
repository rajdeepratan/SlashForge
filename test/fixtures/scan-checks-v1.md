## What to check

Trace where input comes from and where it goes. Look for:

- secrets written into code or config
- injection: SQL, command, path traversal, cross-site scripting, server-side request forgery
- missing or wrong authentication and access checks
- weak or misused cryptography, and unsafe deserialization
- unbounded loops, sizes or requests that let one caller exhaust the service
- personal data or secrets written to logs or error messages
- unsafe defaults in config, containers and CI pipelines

Report a finding only after reading the code that proves it. Each gets one severity:

| Severity | Meaning |
|---|---|
| Critical | Anyone can reach it, and it exposes a secret or data, or gives control |
| High | A signed-in user, or little effort, reaches it |
| Medium | It needs particular conditions |
| Low | Hardening |

Every `envFiles` entry is a finding. Do not open it: its values must not enter the conversation.

