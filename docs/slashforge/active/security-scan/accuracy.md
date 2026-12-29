# Security scan accuracy

## Setup, fixed before the first scored run

**Source.** OWASP Benchmark for Java 1.2 (`OWASP-Benchmark/BenchmarkJava`, GPL-2.0), run only and never
committed here. Its answer file marks each case as a real hole or not.

**Sample.** 100 cases, 50 real and 50 not, spread over its 11 categories, chosen by sorting case names on a
hash with seed `20261229`. A separate pilot of 11 other cases checks the method first.

**What the scan does not see.** Comments are removed. Case, package and address names are replaced, as are
words that give the answer away ("safe", test messages, category names). Support classes and the two
property files the cases read are copied. The answer file and the clone are outside the scanned folder.

**Runs.** One run each: rules only (the script's `rules` command), the full command with Semgrep, and the
full command without it.

**Scoring** (`evals/security-score.js`).

- A case is **flagged** when a saved finding names its file and a weakness number for its category.
- Weakness numbers that count: command injection 77, 78, 88; weak encryption 326, 327; weak hash 327, 328,
  916; LDAP injection 90; path traversal 22, 23, 36, 73; cookie without Secure 319, 614; SQL injection 89,
  564; trust boundary 501; weak randomness 330, 331, 335, 337, 338; XPath injection 91, 643; cross-site
  scripting 79, 80, 83, 87.
- Real and flagged is **found**; real and not flagged is **missed**; not real and flagged is a **false
  alarm**; not real and not flagged is **correctly quiet**.
- A finding with a different weakness number, or in a support class, is listed and not scored: the answer
  file says nothing about it.
- A disputed finding counts as a finding, since the user sees it. How many rest only on disputed findings
  is shown apart.

**Limits.** Java only, small artificial programs, no missing-permission cases, one run per setup, and a
public benchmark that the model and the rule authors may have seen. The figures say nothing about the
weakest area and probably flatter the rest.
