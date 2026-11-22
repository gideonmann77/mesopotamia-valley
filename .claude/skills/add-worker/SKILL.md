---
name: add-worker
description: Register a new Worker in the organization's worker registry (workers.json) over the dashboard HTTP API, so it appears on the dashboard Workers page and can be launched as a Podman pod. Use whenever you are asked to "add a worker", "register a worker", "create a worker for <repo>", to grow the organization, or to give an existing worker a description, capabilities, or profile image. Runs from inside a worker container against the host dashboard.
---

# Add a Worker to the Registry (from inside a container)

A **Worker** is a saved launch definition plus a stable organizational identity:
`repo`, `description`, `capabilities`, a stable `@workers.local` email, and
an optional profile `image`. Worker records live in the host registry manifest and
are surfaced on the dashboard **Workers** page, where they can be **Start**ed as
Podman pods.

This is how the organization **grows itself**: a running Worker uses this skill to
register new peer Workers (or to refine its own record). You are running **inside a
worker pod**, so you cannot touch the host's `workers.json` or its Python directly —
you talk to the host **dashboard HTTP API** over the pod gateway, which performs the
canonical, atomic `create_worker` on the host (it generates the `id`, the stable
`@workers.local` email, and timestamps for you).

## When to use

- "Add a worker for `owner/repo`."
- "Register `<name>` that does X, Y, Z."
- "Grow the team: we need a worker that does <capability>."
- "Give worker `<id>` a description / capabilities / image."

## Prerequisite: find the dashboard

The host dashboard is reachable from inside the pod at the **host gateway**,
`host.containers.internal:<dashboard-port>`. Registered Workers have that URL
injected as `DA_ORG_DIRECTORY_URL` (it ends in `/api/organization`). Derive the API
base by stripping that suffix:

```bash
BASE="${DA_ORG_DIRECTORY_URL%/api/organization}"
echo "$BASE"   # -> http://host.containers.internal:<port>
```

Confirm it answers before doing anything else:

```bash
curl -fsS "$BASE/api/workers" >/dev/null && echo "dashboard reachable" || echo "NOT reachable"
```

> **If `DA_ORG_DIRECTORY_URL` is unset/empty** this pod was not launched as a
> registered Worker, so it cannot self-discover the dashboard port. Do **not** guess
> the port. The registry file is host-only (`~/.config/da/worker-registry/`,
> not mounted into any session), so there is no file to read either. To create
> a Worker, ask the operator to register via the dashboard **+ Register**
> button or the host `da` CLI, or to supply the dashboard base URL.

## Inputs to collect

| Field | Required | Notes |
|-------|----------|-------|
| `name` | yes | Display name on the card, e.g. `Odoo COO`. The host slugifies the id from this (`odoo-coo`). |
| `repo` | yes | Any form `da run` accepts: `owner/repo`, HTTPS, SSH, or local path. |
| `description` | yes | Free text shown on the card. |
| `capabilities` | yes | Free-text summary of what the Worker can do. |
| `image` | optional | Profile avatar — see [Picking an image](#picking-an-image). Default none. |

`id` and `email_address` (`<id>@workers.local`) are generated host-side and must
**not** be passed in.

## Add a worker (canonical path)

`POST $BASE/api/workers` as `multipart/form-data`. The host runs the atomic
`create_worker` and returns the full record (generated `id`, `email_address`,
timestamps):

```bash
BASE="${DA_ORG_DIRECTORY_URL%/api/organization}"
curl -fsS -X POST "$BASE/api/workers" \
  -F 'name=Odoo COO' \
  -F 'repo=gideonmann77/odoo-coo' \
  -F 'description=Operations chief (COO) Odoo worker ...' \
  -F 'capabilities=Oversees inventory, purchases, accounting, invoicing, expenses.'
```

A success response is `{"success": true, "worker": { ... }}`. All four text fields
are required and non-empty — a missing one returns `400`.

To **update** an existing Worker's description/capabilities/image instead, POST the same
form (only the fields you want to change) to `$BASE/api/workers/<id>`.

## Picking an image

The `image` field is a profile avatar shown on the dashboard card. From inside a
container you cannot write the host's images directory directly, so use one of the
two over-the-wire options on the **create or update** POST:

- **Upload a file** — add `-F 'image=@/path/to/avatar.svg'`. The host stores it
  under its images dir and serves it at `GET /api/workers/<id>/image`. Accepted
  extensions: `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`.
- **Reference a URL** — add `-F 'image_url=https://…'`.
- **Omit both** — no image (the default; most workers use this).

**Prefer a self-contained `.svg` upload** over an external URL — no network
dependency and crisp at any size. A small flat avatar (a rounded-square background
in a brand color with a simple glyph or monogram) keeps a worker family visually
consistent. Write the svg to a temp path in the container, then upload it on the
create POST with `-F 'image=@/tmp/<name>.svg'`.

## Verify

List all Workers over the API:

```bash
BASE="${DA_ORG_DIRECTORY_URL%/api/organization}"
curl -fsS "$BASE/api/workers"
```

The API is the only view — the registry file is host-only and not mounted
into sessions.

Then load the dashboard **Workers** page and confirm the new card appears with the
right name, capabilities, stable `@workers.local` email, and image. **Start**
launches it as a pod (`da run --pod <repo>`) and provisions its durable mailbox.

## Reference

- Host registry spec & API: `docs/host/worker-registry/README.md` in the **da2**
  host repo (the dashboard endpoints, the data model, the launch flow).
- Registry data (host-only paths, not visible in the pod):
  `~/.config/da/worker-registry/workers.json`,
  `~/.config/da/worker-registry/images/`.
- Org directory (live peers): `GET $BASE/api/organization`,
  `GET $BASE/api/organization/<worker_id>`.
- Dashboard create/update endpoints: `POST $BASE/api/workers`,
  `POST $BASE/api/workers/<id>`.
