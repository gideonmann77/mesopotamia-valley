# Email Worker — Validation Workflow

> **Status: ships with the skill (the skill is pre-built in the template).**
> Run this to confirm the email-worker skill works in your repo, and re-run it
> after any change to the skill or `src/email_worker/` — it is the mandatory
> validation scenario for email-worker work, per `CLAUDE.md`.

This workflow proves the email-worker skill actions an inbound message
end-to-end and is idempotent. It is meant to run with only what ships in
`src/` — no ad-hoc scaffolding (per the project's Step E/F rules).

## Preconditions

- `CARAPOST_ADDRESS`, `CARAPOST_TOKEN`, `CARAPOST_URL` are set (the worker has a
  live mailbox). Verify with `bin/email-worker whoami` — it errors clearly if any
  are unset.
- The processed ledger (`/data/<reponame>/email-worker/processed.jsonl`) is
  empty or absent (fresh state).
- **Seed ownership:** the runner cannot send *as another identity* (it holds only
  its own token), so **the operator seeds** the test corpus in Step 1 (from
  `admin@workers.local` and/or external-domain senders).
- **Annotations capability probe:** `bin/email-worker whoami` reports
  `annotations_available`. If `true` (the API is deployed), run the annotation
  assertions in steps 4–6; if `false`, validate **ledger-only** behavior instead —
  the skill degrades automatically and logs that annotations are unavailable.

## Steps

1. **Seed a test request (operator action).** The operator sends this worker one
   or more self-contained messages with known subjects — from
   `admin@workers.local`, and optionally from external-domain senders to exercise
   classification. The worker cannot seed *as another sender* itself.
   - *Expected:* `bin/email-worker list-pending` shows each as pending inbound.

2. **Run the skill.** Invoke the email-worker skill.
   - *Expected:* The skill reports it found exactly one unprocessed inbound
     message and selected it.

3. **Observe the action.** The worker performs the requested task using the
   project workflow (plan → implement → validate) or answers inline if it is a
   question.
   - *Expected:* Work artifacts appear where the design says they should
     (e.g. a `plans/email-*/` entry for a code change), and any referenced
     `*.validation.md` passes.

4. **Observe the reply.** A reply is *issued* for each handled message that
   warrants one (everything but `fyi`/`noise`).
   - *Expected:* `bin/email-worker reply …` returns `202` with a `reply_id` and a
     `Re:`-prefixed subject. On this **local-only bus**, replies to
     non-`@workers.local` domains are accepted but not delivered off-box and
     cannot be read back — assert the reply was *issued* (status + `reply_id` +
     the recorded `email-worker.reply-id`). For `@workers.local` recipients (e.g.
     `admin@workers.local`) the reply is genuinely deliverable.

5. **Confirm processed-state.** Inspect both stores:
   - *Ledger (always):* exactly one entry for the test message id, with a
     disposition and the `reply_id`.
   - *Annotations (only if `annotations_available`):* `bin/email-worker show
     {test_id}` (annotations are inline — no raw API call needed) shows
     `email-worker.read=true`, `email-worker.class`, and
     `email-worker.disposition` on the **inbound** message. If annotations are
     unavailable, assert this is skipped and the skill logged "annotations
     unavailable — ledger-only".

6. **Idempotency — let the loop tick again.** Wait one cadence (or invoke the
   single-pass run) with no new mail.
   - *Expected:* The pass finds **zero** unprocessed messages (skipped via the
     annotation read-flag and/or the ledger), takes no action, and sends no
     duplicate reply.

7. **Escalation on a boundary** (when the seed includes a message that requires an
   action outside autonomy — spend or deploy, e.g. an invoice). The worker does
   the part it can (e.g. acknowledges the sender) and escalates the action.
   - *Expected:* `bin/email-worker escalate …` sends to **`admin@workers.local`**
     (`202` + `message_id`); the message is recorded with `disposition=escalated`;
     **no** autonomous spend/deploy occurred.

## Idempotency — independent skip paths

The skip rule is the *union* of the two stores, so each must suppress
re-processing on its own (run after Steps 1–6):

- **Annotation-only:** point the ledger elsewhere
  (`EMAIL_WORKER_LEDGER=/tmp/empty.jsonl bin/email-worker list-pending`) → still
  **zero** pending (handled mail is skipped via `email-worker.read`).
- **Ledger-only:** with annotations unavailable (or ignored), a handled id present
  in the ledger is still skipped → **zero** pending.

## Pass criteria

All steps pass with **no manual intervention** beyond the operator seeding the
corpus in Step 1, using only commands that ship in `src/` (`bin/email-worker …`).
Step 7 (escalation) applies only when the seed includes a boundary-hitting
message. If any step required an ad-hoc command or manual data setup, that is a
gap to close (Step F) before validation counts as passing.
