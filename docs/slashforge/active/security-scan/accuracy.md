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

## Results

Model: Claude Sonnet 5.6, for the scan and its checkers. Semgrep 1.190.0. Run on 2026-12-29 with the scan as of
commit `a74aa60`. Later fixes changed how audits, history and old findings are handled, not what is looked for
or the second check, so it was not run again.

| Run | Found (of 50) | Missed | False alarms (of 50) | Correctly quiet |
| --- | --- | --- | --- | --- |
| Rules only | 45 | 5 | 20 | 30 |
| Full scan with Semgrep | 50 | 0 | 20 | 30 |
| Full scan without Semgrep | 48 | 2 | 0 | 50 |

Per category, as found/missed/false alarm/quiet:

| Category | Rules only | With Semgrep | Without Semgrep |
| --- | --- | --- | --- |
| cmdi | 5/0/3/1 | 5/0/3/1 | 3/2/0/4 |
| crypto | 5/0/0/4 | 5/0/0/4 | 5/0/0/4 |
| hash | 3/2/0/4 | 5/0/0/4 | 5/0/0/4 |
| ldapi | 5/0/4/0 | 5/0/4/0 | 5/0/0/4 |
| pathtraver | 5/0/3/1 | 5/0/3/1 | 5/0/0/4 |
| securecookie | 5/0/0/5 | 5/0/0/5 | 5/0/0/5 |
| sqli | 3/1/4/1 | 4/0/4/1 | 4/0/0/5 |
| trustbound | 2/2/2/3 | 4/0/2/3 | 4/0/0/5 |
| weakrand | 4/0/0/5 | 4/0/0/5 | 4/0/0/5 |
| xpathi | 4/0/3/2 | 4/0/3/2 | 4/0/0/5 |
| xss | 4/0/1/4 | 4/0/1/4 | 4/0/0/5 |

Resting only on a disputed finding: with Semgrep 1 found and 20 false alarms; without, 4 and 0. Without Semgrep the second check disputed four real LDAP injection holes. They stayed saved because they were High.

The two misses without Semgrep were reported under CWE-454, which the fixed list does not count.

The run with Semgrep ended with an error (usage limit) after it had saved every finding and left no file
uncovered, so its final report was not produced. The figures come from the saved findings.
