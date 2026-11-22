# Email Worker — Inbox-Driven Autonomy Loop

> **Status: SHIPS IMPLEMENTED IN THE REPO TEMPLATE.** Every repo scaffolded from
> the template carries this skill pre-built (`SKILL.md` + `bin/email-worker` +
> `src/email_worker/`). Core decisions are settled (see [Decisions](#decisions));
> a few minor defaults are open for the operator to adjust per repo
> ([Remaining defaults](#remaining-defaults-proposed--confirm-at-plan-review)).
> This document is the source of truth for the *email-worker* skill, and is the
> place to change its behavior for your worker. The `SKILL.md` under
> `.claude/skills/` and the code in `src/email_worker/` are derived artifacts —
> re-validate any change with `docs/email-worker/email-worker.validation.md`.

## 1. Intent

Give this worker a single skill that lets it behave like a **digital employee
whose job is its mailbox**. When invoked, the skill walks the worker's carapost
inbox **one message at a time**, and for each unprocessed inbound message it:

1. Reads and understands the message.
2. Decides what the message is asking for (a task, a question, a notification, a
   reply in an ongoing thread, or noise).
3. **Takes action** using every tool and application available to it — shell,
   git, Docker, AWS, the project's docs→plans→src workflow, peer workers, etc. —
   to actually do the work, not just describe it.
4. **Responds** to the sender by email with the outcome (or an acknowledgement
   plus a follow-up plan for long-running work).
5. Records what it did so the same message is never actioned twice.

The framing is deliberately broad: the worker is "responsible for maintaining,
operating, and improving the software stack it maintains," and email is the
control surface through which requests, questions, and notifications arrive.

## 2. Environment & dependencies

This skill is a thin orchestration layer over capabilities that already exist:

| Capability | Source | Notes |
|------------|--------|-------|
| Send / receive mail | `worker-email` skill | wraps carapost; identity in `CARAPOST_*` env vars |
| Discover peers | `worker-directory` skill | `DA_ORG_DIRECTORY_URL`, peer roles/emails |
| Carapost HTTP API | `host.containers.internal:8025` | see surface below |
| Shell / git / Docker / AWS | devcontainer | per `docs/reference/devcontainer.md` |
| Documentation-driven change workflow | `CLAUDE.md` | docs→plans→src, Red/Green TDD, validation |
| Persistent state | `/data/<reponame>/` | **only** durable path across restarts |

### Carapost API surface actually available

```
GET    /inboxes                              → your inbox(es); take [0].id (whoami)
GET    /inboxes/{inbox_id}/messages          → flat list of messages
GET    /messages/{message_id}                → one message (full body + annotations)
POST   /messages/send                        → send / reply
GET    /messages/{message_id}/trace          → delivery trace (debug)
DELETE /messages/{message_id}                → delete a message
POST   /search                               → search — ⚠ annotation filters
                                               (annotations / has_annotation) return
                                               501 Not Implemented on the live build
GET    /health
# Annotations — per-message key→value scratch state on YOUR OWN mail:
GET    /messages/{message_id}/annotations            → list annotations
PUT    /messages/{message_id}/annotations/{key}      → set one (idempotent)
DELETE /messages/{message_id}/annotations/{key}      → remove one
PATCH  /messages/{message_id}/annotations            → bulk set/clear (null clears)
```

> **✓ Annotations API is deployed.** Verified 2026-06-25 against the live carapost
> server: `GET/PUT/DELETE/PATCH /messages/{id}/annotations` all return 200 and
> round-trip, and every message carries an inline `annotations` map. The contract
> matches `/shared/docs/carapost-mail-access.md` and the `worker-email` skill.
> **One exception:** `POST /search` with `annotations`/`has_annotation` filters
> returns **501 Not Implemented**, so unread mail is *not* fetched via search —
> the skill lists the inbox and filters on the inline `annotations` map instead
> (plus the §6 ledger). The skill keeps a one-time capability probe and the local
> ledger (§6) as a fallback, so it stays correct if a future build regresses.

**Other constraints this imposes on the design:**

- **Read/unread via annotations.** The skill marks a handled message with an
  annotation (`email-worker.read=true`) so later polls skip it; the **local
  ledger** (§6) is the durable backup and idempotency floor.
- **No native threading on read.** Messages are a flat list. Replies are just new
  inbound messages. Thread correlation is inferred from `Subject:` (`Re:` prefix)
  and/or participants. (An annotation like `email-worker.thread=<id>` can also
  carry correlation.)
- **Replies are threaded on send.** `reply` passes `in_reply_to` (the id of the
  message being answered) on `POST /messages/send`; carapost writes the
  `In-Reply-To` and `References` headers from it, so the correspondent's mail
  client threads the reply. A core that predates the field ignores it.
- **Inbound vs outbound** is distinguished by `metadata.direction == "inbound"`.
  Only inbound messages are candidates for actioning.
- **Annotations are per-token and own-mail only.** You can annotate only your own
  messages (others' → 404). Keys are `[A-Za-z0-9._:-]`, case-sensitive,
  `carapost.`/`sys.` reserved; prefix ours with `email-worker.` to avoid
  clobbering if the token is shared.

## 3. Proposed behavior

### 3.1 Run shape

The skill runs as a **poll loop on a one-minute cadence** (decision #1). Each
tick:

```
1. Confirm CARAPOST_* env is present (else stop, tell the user).
2. Load the processed ledger from /data/<reponame>/email-worker/.
3. GET inbound messages; filter out: already-processed, self-sent,
   and automated/no-reply senders.
4. Order them: admin@workers.local first, then oldest-first FIFO (proposed).
5. For each message → run the per-message lifecycle (§3.2), processing one
   message fully before starting the next (synchronous — decision #4).
6. When the queue is empty, write a run summary and sleep until the next tick.
```

The minute-cadence loop is driven by the harness — proposed implementation is
the `/loop` skill (`/loop 1m …`) or a `CronCreate` entry; the skill body itself
is a single-pass "drain the inbox now" run that the loop re-invokes. Each pass
is bounded by the inbox: it processes every unprocessed inbound message it finds,
then exits until the next tick.

### 3.2 Per-message lifecycle

For each unprocessed inbound message:

1. **Classify** intent (§3.3).
2. **Plan** the action appropriate to the class.
3. **Act** — do the real work. For substantive software changes this means
   entering the project's own workflow: write a `plans/<desc>/` entry, implement
   against `docs/` with Red/Green TDD, run the relevant `*.validation.md`, and
   commit.
4. **Reply** to the sender with the outcome.
5. **Record** the message id + a one-line disposition in the processed ledger.

The ledger entry is written **only after** the reply is sent, so a crash
mid-action re-processes the message rather than silently dropping it
(at-least-once, idempotency enforced by the ledger check at the top of the loop).

### 3.3 Intent taxonomy (proposed)

| Class | Example | Action |
|-------|---------|--------|
| **Task / request** | "Add a `/metrics` endpoint" | Run the docs→plans→src workflow; reply with result + validation status |
| **Question** | "How does carapost auth work?" | Research and answer in the reply; no code change |
| **Reply in thread** | `Re:` to something we sent | Continue the existing work / answer the follow-up |
| **Notification / FYI** | "Nightly build passed" | Log it; act only if it implies follow-up; usually no reply |
| **Delegation candidate** | needs a peer's capability | Use `worker-directory` → hand off via `worker-email`; tell the sender |
| **Noise / unactionable** | unclear, empty, spam | No action beyond recording; optionally ask the sender to clarify |

### 3.4 Long-running work — synchronous (decision #4)

A code change can take many minutes. The worker handles each message
**synchronously**: it blocks on the work and sends **one** reply with the final
result. No separate acknowledgement email, no background task hand-off. A single
hard task therefore stalls the rest of that pass — acceptable, because the loop
fires again every minute and the processed ledger means nothing is lost or
double-handled. If a task is so large it can't finish within a tick, the worker
still completes it on that pass before the next tick begins (passes do not run
concurrently).

## 4. Autonomy & safety boundaries (decisions #2, #3)

Because this worker can act on the live stack, these boundaries are settled:

- **Allowed without asking**: read code/inboxes, research, run tests &
  validation, write to `plans/`, implement changes in `src/`, **commit code**
  (decision #2), reply to mail directly (decision #3), message peer workers.
- **Not allowed**: **deploying to AWS or any external infra** (decision #2),
  anything that spends money, disabling safety controls. When a request requires
  one of these, the worker does the part it can (e.g. prepare the change + commit)
  and **escalates the deploy step to `admin@workers.local`** rather than doing it.
- **Never**: destructive/DoS actions, mass-mailing, irreversible deletion of
  others' data.
- **`git push`**: proposed allowed on the worker's own branch only; pushes to
  shared/protected branches escalate. (Confirm at plan review.)
- **Replies are sent directly** (decision #3) — not staged as drafts.
- **Loop avoidance** (hard rules): never reply to your own address; never reply
  to `no-reply`/automated senders; at most **one** automated reply per inbound
  message, and never reply to our own outbound, to prevent two workers
  ping-ponging forever.
- **Escalation is a first-class route** — not just a reply. The worker sends a
  summary to the operator whenever it is blocked by a boundary above, a missing
  permission/credential, or genuinely ambiguous scope, rather than guessing.
  **The default (and current) escalation address is `admin@workers.local`.** This
  is a dedicated send *to the operator*, distinct from replying to the inbound
  sender; both can happen for one message (e.g. acknowledge the sender **and**
  escalate the action it requires, as with an invoice that needs payment).

## 5. Integration with the docs→plans→src workflow

When an email requests a real change, the skill does **not** freelance edits. It
enters the standard project loop from `CLAUDE.md`:

1. Create `plans/email-<short-desc>/README.md` capturing the request and which
   `*.validation.md` workflow(s) will prove it.
2. Implement via Red/Green TDD against `docs/`.
3. Run the validation workflow(s); record results in `validation-results.md`.
4. Log any docs gaps in `feedback.md`.
5. Reply to the requester summarizing outcome + validation status; link the plan.

This keeps email-driven work auditable and consistent with everything else in
the repo.

## 6. State, annotations & idempotency (decision #6)

Processed-state is recorded **two ways** (per decision #6 — carapost annotations
*and* local filesystem storage): native carapost annotations on the message
itself, backed by a durable local ledger.

- **Carapost annotations (primary, inbox-visible).** When the annotations API is
  available, the skill annotates the inbound message **in place** as it handles
  it, so the inbox is self-describing and any later run (or peer tool sharing the
  token) sees the same state:

  | Annotation key | Example value | Meaning |
  |----------------|---------------|---------|
  | `email-worker.read` | `true` | handled — skip on later polls |
  | `email-worker.class` | `task` / `question` / `fyi` / `delegated` / `noise` | classification |
  | `email-worker.disposition` | `done` / `escalated` / `answered` / `ignored` | outcome |
  | `email-worker.reply-id` | `<outbound-message-id>` | the reply we sent, if any |
  | `email-worker.thread` | `<thread-id>` | thread correlation (optional) |

  Set them in one round-trip with `PATCH /messages/{id}/annotations`. The
  read-skip filter is `annotations["email-worker.read"] == "true"`, applied to the
  **inline `annotations` map** returned with each inbox message (server-side
  `POST /search` annotation filtering is **501 / not implemented** — see §2, so we
  do not rely on it). This works for **every** message — including FYI/noise that
  get no reply — because the
  annotation lives on the inbound message, not on an outbound carrier.

- **Local ledger (durable backup + audit + idempotency floor).**
  `/data/<reponame>/email-worker/processed.jsonl`, one JSON line per handled
  (in a repo that backs several Workers — it ships `.da/workers/` — each
  Worker's own `/data/<reponame>/email-worker/<DA_WORKER_ID>/processed.jsonl`,
  so two Workers never share handled-state)
  message: `{id, from, subject, class, disposition, reply_id, ts}`. Written after
  handling. It is the **fallback read/unread memory** whenever annotations are
  unavailable (see the deployment prerequisite in §2) and the cross-message audit
  trail for run summaries. The skip check is the union: skip if the message is
  annotated read **or** present in the ledger.

- **Why both** (decision #6): annotations make the inbox self-describing and
  survive this worker being replaced; the ledger survives an annotation-write
  failure and works even before the annotations API ships. The ledger is the
  idempotency floor — if it has the id, we never re-action, even if the
  annotation write was lost.

- **Thread map**: a small index in `/data/<reponame>/email-worker/` keyed by
  normalized subject (strip `Re:`), correlating a thread to the plan/work it
  spawned, so a `Re:` reply continues the right thread (proposed; light v1).
  Mirrored into the `email-worker.thread` annotation when available.

## 7. Draft validation workflow

A full numbered workflow lives in
[`email-worker.validation.md`](./email-worker.validation.md). In outline, it
sends the worker a known test email, runs the skill, and asserts that the worker
(a) actions it correctly, (b) replies, and (c) records it so a second run is a
no-op. This is the mandatory validation scenario any implementation plan must
reference.

## Decisions

Settled with the operator:

1. **Trigger model** — a **poll loop on a one-minute cadence**. Each tick drains
   the unprocessed inbound queue, then sleeps (§3.1).
2. **Autonomy ceiling** — the worker **may commit code** autonomously, but
   **may not deploy to AWS / external infra** (it prepares + escalates those).
3. **Replies** — **sent directly**, not staged as drafts.
4. **Long-running work** — **synchronous**: block and send one reply with the
   final result (§3.4).
5. **Mail surface** — **carapost only**. Gmail/Calendar/Drive are out of scope
   for v1.
6. **Processed-state** — **dual**: native carapost per-message **annotations**
   (`email-worker.read`, `.class`, `.disposition`, …) on the inbound message,
   **plus** a durable local filesystem ledger as backup/audit and idempotency
   floor (§6). The annotations API (`/messages/{id}/annotations`) is **deployed and
   verified live** (§2), so we annotate the message in place rather than relying on
   reply headers; the only gap is server-side annotation *search* (501), which the
   skill does not depend on.

## Remaining defaults (proposed — confirm at plan review)

These are not blockers; reasonable defaults are chosen so implementation can
proceed. Override any of them when reviewing the plan.

- **Ordering** — `admin@workers.local` first, then oldest-first FIFO.
- **Threading** — light correlation via normalized `Subject` + a local thread
  map; not full RFC-822 threading.
- **Escalation address** — `admin@workers.local` (**confirmed** as the default
  escalation path; see §4).
- **`git push`** — allowed on the worker's own branch; pushes to shared/protected
  branches escalate.
- **Skill name** — `email-worker`.
- **Audit trail** — a `plans/email-<desc>/` entry is created **only** for emails
  that change `src/`; questions/FYIs are handled inline and recorded in the
  ledger only.
- **No-reply messages** — FYI/noise get no reply; they are still marked handled
  via an `email-worker.read` annotation and a ledger entry.

## Runtime prerequisites

The skill ships built; for it to actually run end-to-end in a given repo, two
environment prerequisites must hold (both are normal for a dashboard- or
`da run --pod`-launched Worker):

1. **Mailbox credentials present.** `CARAPOST_ADDRESS=<reponame>@workers.local`,
   `CARAPOST_URL`, and `CARAPOST_TOKEN` are injected at launch; `GET /inboxes`
   resolves the worker's inbox. (`bin/email-worker whoami` is the check; it errors
   clearly if any are unset.)

2. **Annotations API deployed.** `GET/PUT/DELETE/PATCH /messages/{id}/annotations`
   round-trip live and messages carry an inline `annotations` map (§2), so the
   annotation half of decision #6 is exercised, not just the ledger fallback. The
   **one** residual gap is server-side annotation *search* (`POST /search` →
   **501**); the skill never depended on it — it filters the inline map — so this
   is non-blocking.

**Residual / non-blocking items:**

- **Annotation search (501).** If a future carapost build implements
  `POST /search` annotation filters, the inbox scan could be replaced by a direct
  query; the current inline-map filter is correct regardless. (Flag to the
  carapost owner; not actionable from this repo.)
- **Capability probe retained.** The skill still probes annotation availability
  once and degrades to ledger-only if a future build regresses — so it is correct
  whether or not annotations are deployed.
- The "Remaining defaults" above were implemented as proposed and are open for
  operator sign-off.
