---
name: become-worker
description: Declare THIS repo a da2 Worker by writing the `.da/worker.yaml` identity marker, committing, and pushing. Opt-in self-registration — the repo becomes the source of truth for its Worker identity, and the next `da run` of it auto-registers it in the host registry and launches it in worker mode. Use when the operator says this repo should "become a worker", "register itself as a worker", or "run as a da2 worker".
---

# Become a Worker (register this repo, from inside it)

A repo **declares itself a da2 Worker** by shipping `.da/worker.yaml`. On the
next `da run` of the repo, the host reads the marker after clone, upserts the
worker registry from it, and launches the repo in worker mode (stable
`<id>@workers.local` mailbox + `DA_WORKER_*` identity env + dashboard
presence). Becoming a worker is **opt-in and deliberate** — nothing scaffolds
this marker automatically; invoking this skill is the opt-in.

This skill operates on the **current repo** (the working tree you are in),
unlike `add-worker`, which registers *other* (peer) workers over the dashboard
API without touching any repo.

## Procedure

1. **Idempotency check.** If `.da/worker.yaml` already exists, print it and
   stop. The marker is this repo's identity source of truth — never overwrite
   it. (Only proceed if the operator explicitly asked to change it, and then
   only edit the fields they named. `id` is permanent: it keys the mailbox,
   the dashboard URL, and cross-run usage history.)

2. **Derive the identity defaults** from the repo:

   ```bash
   ORIGIN=$(git remote get-url origin)          # e.g. https://github.com/<owner>/<repo>.git
   REPO=$(basename -s .git "$ORIGIN")
   OWNER=$(basename "$(dirname "${ORIGIN%.git}")" | sed 's/.*://')
   ID=$(echo "$REPO" | tr '[:upper:]' '[:lower:]')
   ```

   Defaults: `id`/`name` = the lowercased repo name,
   `description: Local Docker worker for <owner>/<repo>.`,
   `capabilities: Runs and improves the <repo> application locally.`,
   `backend: docker`. Ask the operator only if they want overrides.

3. **Write the marker** at `.da/worker.yaml`:

   ```yaml
   # .da/worker.yaml — declares this repo a da2 Worker (source of truth).
   id: <id>
   name: <id>
   description: Local Docker worker for <owner>/<repo>.
   capabilities: Runs and improves the <repo> application locally.
   backend: docker
   ```

   Do **not** include `email`, `budget`, or `image` — those are host-managed
   (email is derived as `<id>@workers.local`; budgets are set only from the
   host/dashboard and can never be self-declared).

4. **Commit and push** to the default branch:

   ```bash
   git add .da/worker.yaml
   git commit -m "chore: declare this repo a da2 worker (.da/worker.yaml)"
   git push
   ```

5. **Report**: the repo now declares itself a Worker. The next
   `da run <owner>/<repo>` auto-registers it (it appears in the dashboard
   Workers page as `<id>`) and launches it in worker mode. If a session for
   this repo is already running, the registration takes effect on its next
   launch.

## `--multi`: one of several Workers in this repo

When this repo is a **team** — several Workers sharing one codebase, each
with its own identity and mailbox — do not write `.da/worker.yaml`. Write
one file per Worker under `.da/workers/` instead (the two forms are
exclusive; a repo with both is refused at launch):

```bash
mkdir -p .da/workers
cat > .da/workers/<id>.yaml <<'YAML'
# .da/workers/<id>.yaml — one of this repo's Workers (source of truth).
description: <what this Worker does>
capabilities: <one line>
backend: docker
YAML
git add .da/workers/<id>.yaml && git commit -m "chore: declare Worker <id> (.da/workers/)" && git push
```

The file stem is the id (and the name); an empty file declares a Worker with
every default. Such a repo is launched **by id**: `da run <owner>/<repo>
--worker <id>`, the dashboard Start, or `dfleet domain worker <d> start <id>`.
Keep each Worker's own docs, journal and handoff under `workers/<id>/`, and
write only under your own directory. Spec: `docs/host/worker-registry/README.md`
("Several Workers in one repo").

## Notes

- **`id` is permanent** — pick it once. Changing it later orphans the mailbox
  and prior usage history under the old id.
- This skill is Docker-only (`backend: docker`); marker auto-registration is
  Docker-first on the host.
- Spec: `docs/host/worker-registry/README.md` ("Repo-declared workers") in the
  da2 host repo.
