---
name: code-review
description: Exhaustively review every line in a diff from a fixed point along three independent axes—repository standards, the originating spec, and security—with evidenced findings, explicit coverage, and bounded fix verification.
---

# Code Review

Review one immutable diff against:

- **Standards** — repository instructions and documented coding standards.
- **Spec** — the originating issue, PRD, or acceptance criteria.
- **Security** — vulnerabilities the diff introduces or exposes. Always available; it needs no spec or documented standard.

## Prepare

1. Pin the requested input. Resolve committed endpoints to SHAs; if staged or working-tree changes are included, capture one patch snapshot. Give every reviewer that same immutable diff. Stop on invalid or empty input.
2. Find the spec from commit references, a user-provided path, or matching files under `docs/`, `specs/`, or `.scratch/`. If none exists, mark the Spec axis unavailable.
3. Find applicable repository instructions and standards such as `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, and `CODING_STANDARDS.md`.
4. Inventory the complete diff: files, hunks, additions, deletions, renames, and binary files. Never rely on one possibly truncated diff output.
5. Find the specs of the changes. what feature it delivers, or what issue it solves. Use PR summary or linked issues or user provided context. If not sure, Ask user before proceeding. Sometimes its possible to understand the spec from the code changes as well.
6. Map the security surface the diff touches: entry points, untrusted inputs, trust boundaries, privileged operations, secrets, and sensitive data.

## Review

- Inspect every added, changed, and deleted line in every file, including tests, docs, configuration, migrations, lock/generated files, renames, and binaries. Read surrounding code and call sites where needed.
- Maintain a file-and-hunk checklist against the inventory. Inspect file by file or in smaller batches so output cannot hide lines through truncation. Do not finish with an unchecked line or hunk.
- Report only issues introduced by the diff. A blocker requires evidence of an acceptance, correctness, security, data-loss, compatibility, or explicit required-standard violation. Style preferences, generic code smells, speculative hardening, optional refactors, and unrelated debt are non-blocking advisories.
- For findings, provide severity, `file:line`, the violated spec/rule or invariant, a concrete failure scenario, evidence, and the smallest valid fix. Do not report vague possibilities.
- Return `PASS` or `CHANGES NEEDED`, then blockers, advisories, and coverage totals. `PASS` means zero blockers, not zero possible improvements.

### Security

Run this as its own pass over the full inventory, not as a side note of the other two axes. Check each area the diff touches and mark the rest not applicable:

| Area | Look for |
| --- | --- |
| Injection | Untrusted input reaching SQL, shell, templates, HTML, file paths, URLs (SSRF), or deserializers |
| Access control | Missing or weakened authentication, authorization, ownership, or tenant checks; CSRF; mass assignment |
| Secrets and data | Hardcoded credentials; secrets or personal data in logs, errors, responses, URLs, or fixtures |
| Cryptography and sessions | Weak algorithms or randomness, disabled TLS verification, flawed token expiry, storage, or comparison |
| Dependencies and supply chain | New or changed packages, install scripts, unpinned sources, unexpected lockfile changes |
| Configuration and CI | Permissive CORS, debug modes, public exposure, broad permissions, untrusted input in workflows |
| Abuse and concurrency | Exploitable races, unbounded resource use, missing limits on sensitive operations |

- Trace the path from attacker-controlled source to sink, including the callers and existing guards outside the diff. Treat deleted or loosened checks as carefully as new code.
- Each finding states who the attacker is, what access they need, the exploit path, and the impact. Rate severity from impact and reachability. Without a reachable path it is an advisory, except an exposed secret, which is always a blocker.
- Never print a secret's value. Cite its location and recommend rotation.
- Report an issue that fits several axes once, under Security, and reference it from the others.

### Coverage

Compare every axis's coverage report with the inventory. If anything is missing, review only the missing batches before reporting; an incomplete review cannot pass.

## Report

- Present `## Standards`, `## Spec`, and `## Security` separately. Under Security, list the areas checked and those not applicable, even when there are no findings. End with blocker and advisory counts per axis. Do not let advisories change a pass into failure.
- Also when presenting, each findings should have severity, High, Medium, Low and clarify which ones must be fixed before proceeding.
- Recommend `FIX BEFORE PROCEEDING`, `CONSIDER FIXING`, or `PROCEED` from the evidenced severity, confidence, and risk, and name the findings that drive the recommendation. The review is read-only: the user decides whether to fix. Ask for that decision and do not edit or dispatch a fixer without explicit approval.
- Do not report advisories unless user asks for them.
- Provide a TL;DR section in the end in short in a table

