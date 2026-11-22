---
name: next-issue
description: Look at this repo's open GitHub issues, prioritize them, and implement the single most important one end-to-end — claim it with a comment, build it following the repo's own workflow, validate, and push with a `Closes #N` footer so the issue auto-closes. Use when the operator says "work the backlog", "pick the next issue", "what should we do next — go do it", or on a schedule to keep the backlog draining. One issue per invocation.
---

# Work the next most important issue

Backlog-driven work: pick **one** open GitHub issue — the most important one —
and take it from triage to a pushed, validated change that closes it. This
complements `email-worker` (inbox-driven work). It operates on the **current
repo** (derive `owner/repo` from `git remote get-url origin`).

## Guard rails

- **Clean tree required.** If `git status --porcelain` is non-empty, stop and
  tell the operator — never mix backlog work into unrelated changes.
- **One issue per invocation.** Finish (or cleanly abort) before another.
- **Skip** issues labeled `blocked` or `question` — those need the operator.
- If an issue already has a recent "claiming" comment from another worker,
  skip it (someone is on it).

## Procedure

1. **Fetch the backlog:**

   ```bash
   gh issue list --state open --limit 100 \
     --json number,title,body,labels,comments,createdAt,assignees
   ```

   **A repo that backs several Workers** (it ships `.da/workers/`) has one
   backlog for all of them, so drain only your own: add
   `--label "worker:$DA_WORKER_ID"` to the list command and leave every
   other issue to the Worker it is labelled for. An issue with no
   `worker:<id>` label on such a repo is unassigned — skip it (the operator
   or ceo labels it). A single-Worker repo needs no label.

   If there are no open issues (after the skips above), report that and stop.

2. **Prioritize.** Rank by, in order:
   1. **Operator signals** — `priority`/`urgent`-type labels, explicit
      operator comments ("do this first"), assignment.
   2. **Unblocking value** — issues other issues or work depend on.
   3. **User-facing impact** — bugs before features before chores, breadth of
      effect.
   4. **Effort** — between comparably important issues, prefer the smallest
      change with the largest effect.

   Produce a short ranked list with a one-line rationale per issue. The top
   item is the pick.

3. **Claim it** so parallel workers never double-work an issue:

   ```bash
   gh issue comment <N> --body "Claiming this — starting work now. Plan: <one-line plan>."
   ```

4. **Implement it following this repo's own workflow.** Read the repo's
   `CLAUDE.md` and honor whatever it prescribes (docs-first edits, a
   `plans/<short-description>/` entry, tests-before-code, validation
   workflows). The issue states *what*; the repo's workflow governs *how*.
   If the issue is ambiguous, adopt the smallest reasonable interpretation and
   record the interpretation in the work log/plan.

5. **Validate.** Run the repo's tests and any validation workflow the repo's
   process requires for the touched area. Do not push unvalidated work.

6. **Commit and push to `main`** (the default branch) — never leave the work
   sitting uncommitted. Include everything the change produced: the
   implementation, tests, docs edits, and any plan/work-log artifacts the
   repo's workflow requires. The commit carries a closing footer so the push
   auto-closes the issue:

   ```bash
   git add <files>
   git commit -m "<change summary>

   Closes #<N>"
   git push origin main
   ```

   After pushing, `git status --porcelain` must be clean (untracked artifacts
   that pre-date this run excepted). If the repo's default branch is not
   `main`, push to the actual default branch and say so in the report.

7. **Confirm closure** (`gh issue view <N> --json state -q .state` →
   `CLOSED`). If the footer didn't close it (e.g. pushed to a non-default
   branch), close it manually with a comment linking the commit:

   ```bash
   gh issue close <N> --comment "Done in <sha>: <one-line summary>."
   ```

8. **Report** to the operator: the ranked backlog and why this issue won, what
   was changed, how it was validated, and what remains open.

## Notes

- Issues whose scope is genuinely large may be implemented as a first
  meaningful slice; say so in the claim comment and leave the issue open with
  a progress comment instead of a `Closes #N` footer.
- In a worker container, `gh` is authenticated via the injected `GH_TOKEN`; on
  a host checkout, via the operator's `gh auth login`. No extra setup.
