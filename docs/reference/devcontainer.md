# Devcontainer Environment Guide

This document provides essential information for agents (Claude) operating inside a devcontainer.

## Quick Reference

| What | Where/How |
|------|-----------|
| Your workspace | `/workspace/<reponame>` |
| Shared resources | `/shared` (read-only) |
| Persistent data | `/data/<reponame>` (read-write, survives container restart) |
| Infrastructure | `/infra` (read-write, shared across all containers) |
| Host machine | `host.docker.internal` (not `localhost`) |
| Run Claude with auto-approve | `claude-auto 'prompt'` |
| Reference material | `/ref` (read-only, from the host ref dir: `~/ref` on a checkout, `DA_ROOT/ref` in a packaged install); per-repo extras via `.da/mounts.yaml` |
| Secrets | `da-secret get <name>` — never a credential file on disk |
| AWS access | Automatic via shared ECS credential sidecar at `127.0.0.1:51679` |
| Query past session history | `da-history` CLI (DuckDB views over `~/.claude/projects/*.jsonl`) — see [docs/container/session-history/README.md](../session-history/README.md) |
| Durable data (S3 data plane) | `/data/<reponame>` auto-syncs to `s3://da2-data-<acct>/<reponame>/` (`da-data` daemon) — see [docs/container/da-data/README.md](../container/da-data/README.md) |

> **CRITICAL: Persistent Data**
>
> **All persistent data MUST be stored in `/data/<reponame>`.** Everything outside of `/data/<reponame>` and `/workspace/<reponame>` is ephemeral and **will be deleted when the container exits**. Do not store important files in `/tmp`, `/home`, or anywhere else — they will not survive a container restart.

## Network Access

### Connecting to Host Services

**IMPORTANT**: Inside the container, `localhost` refers to the container itself, NOT the host machine.

To connect to services running on the host (databases, APIs, dev servers):

```bash
# WRONG - connects to container's localhost
curl http://localhost:3000

# CORRECT - connects to host machine
curl http://host.docker.internal:3000

# Examples
psql -h host.docker.internal -p 5432 -U user dbname
mysql -h host.docker.internal -P 3306 -u user -p
redis-cli -h host.docker.internal -p 6379
curl http://host.docker.internal:8080/api/health
```

### Environment Variables

If you need to configure applications to use the host:
```bash
export DATABASE_HOST=host.docker.internal
export API_URL=http://host.docker.internal:8000
```

## Worktree Mode

You may be running in **worktree mode** if the repository was started with `da run -w`. This has important implications:

### How to Detect Worktree Mode

```bash
# Check if .git is a file (worktree) or directory (clone)
if [ -f /workspace/<reponame>/.git ]; then
    echo "Running in WORKTREE mode"
    cat /workspace/<reponame>/.git  # Shows path to source repo
else
    echo "Running in CLONE mode"
fi
```

### Worktree Behavior

- **Commits are instant**: Changes committed here appear immediately in the source repository on the host
- **Branch isolation**: You're on a dedicated branch (e.g., `da-worker-<container-name>`)
- **No network needed**: The repository is linked, not cloned
- **Shared history**: You have access to all branches and history from the source repo

### Working with Worktrees

```bash
# See your current branch
git branch --show-current

# See all branches (including from source repo)
git branch -a

# Commits appear in source repo immediately
git add -A && git commit -m "message"
# Host can now see this commit on your branch

# DON'T push in worktree mode - commits are already local to the host
```

## File System Layout

```
/workspace/<reponame>/   # Your repository (read-write)
├── .git                 # Git data (file if worktree, directory if clone)
├── .env                 # Materialized at startup from the secrets this
│                        #   session is granted — see "Credentials, secrets,
│                        #   and egress" below. NOT a copy of an operator file.
└── [repo files]

/shared/                 # da2's shared/ directory (read-only)
├── bin/                 # da-* tools, on PATH
├── docs/                # Cross-cutting environment notes
├── skills/              # Skills symlinked into .claude/skills/ at startup
└── template/            # The scaffold, incl. this guide's canonical copy

/data/<reponame>/        # Persistent storage (read-write)
                         # Survives container restarts, mirrored to S3
                         # ⚠️ USE THIS for anything that must persist

/infra/                  # Infrastructure state (read-write)
                         # Shared across all containers
                         # Mounted from ~/infra on host
                         # For terraform state, IaC configs, shared infra tooling

/ref/                    # Global reference material (read-only)
                         # Anything the operator drops in ~/ref on the host

/opt/shared-bin/         # Binaries published by other containers (read-write)
                         # Managed with `da-tools`; on PATH

/run/da/ports.json       # Host port mapping manifest (see da-port, below)
/run/da-control/         # Lifecycle signal file (see da-stop / da-restart)
                         # + mail-loop.json: the mail trigger's status for
                         #   this session, written by caravan (see da-mail-status)

/home/claude/            # Home directory (EPHEMERAL — lost on container exit)
└── .claude/             # Claude credentials
                         # (no .gitconfig and no .ssh key: git identity is system
                         #  config, git credentials come from the egress door)
```

## Reference Material and Extra Mounts

There are two ways to get host files into a container. Neither involves
`.da/refs.yaml`, which has been **removed entirely**.

**`/ref` — global, zero-config.** Anything the operator puts in `~/ref/` on
the host is visible read-only at `/ref/` in *every* container:

```bash
ls /ref/
grep -r "function" /ref/other-project/src/

echo test > /ref/foo.txt   # Error: Read-only file system
```

**`.da/mounts.yaml` — per-repo, explicit.** A repo can commit a manifest
declaring extra host paths to mount into *its own* container only:

```yaml
mounts:
  - host_path: ~/secrets
    container_path: /mnt/secrets   # must be absolute
    read_only: true                # default
    copy: true                     # snapshot to a host cache, mount the copy
  - host_path: ~/Library/Messages
    data_path: mydata/messages     # relative to ~/data -> /data/mydata/messages
    copy: true
    files: [chat.db, chat.db-wal, chat.db-shm]
```

`copy: true` makes the read happen in the host `da` process (which holds macOS
Full Disk Access) rather than in the Docker VM, so TCC-protected sources work
and you get a stable snapshot instead of a live, locked file. Read-only by
default and deliberately per-repo — this is least-privilege access to a
specific host file, not a general escape hatch.

## Available Tools

### Claude Code
```bash
# Interactive mode
claude -p 'your prompt'

# Auto-approval mode (skips permission prompts)
claude-auto 'your prompt'

# Or as an alias
claude --dangerously-skip-permissions 'your prompt'
```

### Container Lifecycle Commands

`da-stop`, `da-restart`, and `da-rerun` ask the host to tear down / restart the
container. They work from **any** process in the container, not just the
interactive prompt — a nested Claude session or automation script can run
`da-restart` and the host will restart the container (preserving the workspace).
From the interactive top shell they exit it with a contract code; from a nested
or non-interactive shell the on-PATH scripts write an action word to the control
file `/run/da-control/signal` (bind-mounted to `<da-root>/.workers/<name>.ctl/`),
which the host attach loop watches. The restart terminates the in-flight session
when the container goes down — expected.

See [`da-lifecycle`](../container/da-lifecycle/README.md) and
[Startup Configuration — Container Lifecycle Commands](../startup-config/README.md#container-lifecycle-commands)
for full details.

### Git

Git works over **HTTPS**, authenticated by a credential helper — not by SSH
keys — **no SSH key or agent socket exists in a session**, and a
`git@github.com:` remote is rewritten to HTTPS by a system-level `insteadOf`.
The entrypoint registers `da-secret git-credential` as the **system**
`credential.helper` (nothing of the host's git config is mounted over yours,
so nothing can shadow it), and `git push` finds a credential without any
token sitting in the environment:

```bash
git status
git add -A
git commit -m "message"
git push origin main   # credential supplied by the helper
```

If the push host is **governed** by the egress door, the helper deliberately
returns a *placeholder* and the real credential is injected on the wire. That
is working as designed — see below.

### Docker (Docker-out-of-Docker)
The host's Docker socket is mounted, so you can run Docker commands:
```bash
docker ps
docker build -t myimage .
docker run --rm myimage
```

A transparent socket proxy automatically labels any child containers you create with the parent DA container name (`da.parent` label) and creation timestamp (`da.created-at` label). This enables querying child containers from the host:
```bash
# From host: find all child containers spawned by a DA container
docker ps --filter "label=da.parent=<container-name>"
```

### AWS CLI
AWS credentials are available in every DA container automatically via a shared ECS credential sidecar:
```bash
# Credentials are provided via shared sidecar — no setup needed, no flag required
aws sts get-caller-identity
aws s3 ls
aws ec2 describe-instances

# boto3 also works out of the box
python3 -c "import boto3; print(boto3.client('sts').get_caller_identity())"
```

A shared credential sidecar (`da-aws-sidecar`) runs on the host at port `51679`. The AWS SDK finds credentials automatically through the `AWS_CONTAINER_CREDENTIALS_FULL_URI` environment variable, which points to `http://127.0.0.1:51679/creds`.

**Note**: STS credentials expire (~1 hour). If AWS calls start failing with auth errors, ask the user to run `da creds refresh` on the host.

### Standard Tools
- `python3` / `python` - Python 3.12
- `node` / `npm` - Node.js 20.x
- `npx playwright` - Browser automation (Chromium pre-installed)
- `git` - Version control
- `aws` - AWS CLI v2
- `curl` / `wget` - HTTP requests
- `jq` - JSON processing
- `vim` - Text editor
- `duckdb` - SQL engine (used by `da-history` for session history queries)

### The `da-*` tools (`/shared/bin`, on PATH)

| Tool | What it does |
|------|--------------|
| `da-secret` | Fetch a named secret (`get`), run one command with it (`exec`), or emit the granted env (`env` / `env-file`). The credential channel. |
| `da-auth` | Complete an OAuth flow from inside the container via the host credential broker. When a connector answers `reauth_required`, `da-auth login <provider>` opens the consent in the operator's browser and waits for it; then run `/mcp` in Claude Code to reconnect the server. |
| `da-approvals` | List and answer pending approval holds on proxied calls. |
| `da-port` | Translate a container port to the host port it is published on. |
| `da-data` | S3 data-plane sync for `/data/<reponame>` (`drain`, `rm`, `daemon`). |
| `da-history` | Query past Claude Code session JSONL via DuckDB views. |
| `da-tools` | Publish / list / remove binaries in the shared `/opt/shared-bin` volume. |
| `da-stop`, `da-restart`, `da-rerun` | Ask the host to tear down or restart this container (see above). |
| `da-signal` | Low-level writer behind the lifecycle commands. |
| `da-web-session` | Start the browser terminal (tmux + ttyd on port 8009). Pre-warmed at startup. |
| `da-budget-sample` | Budget statusLine sampler; installed as the workspace statusLine. |
| `merge-to-main.sh`, `sync-from-main.sh` | Merge this branch into `main` / pull `main` in. |

Run any of them with `--help`.

## Credentials, Secrets, and Egress

**There are no credential files in this container, and that is deliberate.**
Credentials are held by the host (`caragate`) and reach you in exactly three
ways. The only thing this container holds is `DA_SESSION_TOKEN`, which proves
*who the session is* — it is not an upstream credential.

### 1. The workspace `.env`

`/workspace/<reponame>/.env` is **generated at startup** from the env-mapped
secrets this session is granted, minus anything its policy revokes. It is not
a copy of an operator env file — there is no such mount, and there is no
wholesale fallback. If the file is missing or thin, the daemon granted
nothing; that is a policy outcome, not a bug to route around.

```bash
# Regenerate it (e.g. after the operator grants a new secret)
da-secret env-file /workspace/<reponame>/.env
```

### 2. `da-secret`, per command

```bash
da-secret get github                        # print one secret
da-secret exec github GH_TOKEN gh api user  # value exists only in that child
da-secret env                               # export lines for shell-export vars
```

Login shells already eval `da-secret env`, so `gh` and `flyctl` authenticate
without you doing anything.

### 3. Injected on the wire — sentinels

When the session runs behind the **egress door** (`HTTPS_PROXY` /
`HTTP_PROXY` point at `127.0.0.1:51683`), a credentialed CLI is given a
*sentinel* instead of a real token:

```bash
echo $GH_TOKEN
# da2-injected:github
```

> **This is correct. Do not try to "fix" it.** The CLI needs *some* token to
> run; the proxy swaps in the real value on the wire and masks it out of the
> response. `gh api user` reports the real injected identity. Replacing the
> sentinel with a token you found somewhere defeats the whole design — and
> there is no real token in the container to find.

Other things that follow from egress being on:

- TLS to a governed domain is terminated by the proxy, presenting a leaf
  signed by a per-host CA. That CA certificate is installed into the trust
  store at `/run/da/egress-ca.pem`, so stock `git`, `curl`, `node` and
  `python` all trust it. A certificate warning from a governed host means the
  CA install failed — report it, do not disable verification.
- A call may be **held** for human approval rather than refused. Client
  timeouts are set to 72h on purpose: wait, or check `da-approvals`.
- Credential values are masked out of response bodies before they reach you.
- **`unexpected EOF` / `unexpected end of file` on HTTPS calls to a governed
  host means the egress door is down on the host — NOT that the remote
  service is unreachable.** The in-container bridge accepts your connection
  and then drops it when the host proxy is dead, so a down proxy reads as a
  flaky network. There is no SSH fallback (a session holds no SSH key), so
  do not try to route around it: report the door outage to the operator and
  do not abandon pushes or deploys on EOF alone. A `401`/`403` from GitHub,
  by contrast, means this session holds no github grant (`da-grants`).

### Mail

Every session gets shared-mailbox access (`general@` / `notifications@`) via
`CARAPOST_PRINCIPAL_TOKEN` + `CARAPOST_SHARED_MAILBOXES`. A registered Worker
additionally gets its own stable inbox via `CARAPOST_ADDRESS` /
`CARAPOST_TOKEN`. Start from the `worker-email` skill; the full note is at
`/shared/docs/carapost-mail-access.md`.

## Persistent Data

> **All persistent data MUST be stored in `/data/<reponame>`.** Anything stored elsewhere (except `/workspace/<reponame>`) **will be lost when the container exits.**

Use `/data/<reponame>/` for anything that should survive container restarts.

`/data/<reponame>` is also mirrored to the shared **S3 data plane**
(`s3://da2-data-<account-id>/<reponame>/`) by a background `da-data` daemon:
it hydrates missing files at container start and drains your new/changed
files every few minutes, so data survives even remote (AWS) sessions and is
shared across backends. `da-data drain` pushes immediately; `da-data rm
<path>` is the only way deletes propagate. See
[docs/container/da-data/README.md](../container/da-data/README.md).

```bash
# Cache downloaded files
curl -o /data/<reponame>/large-model.bin https://example.com/model.bin

# Store analysis results
python analyze.py > /data/<reponame>/results.json

# Shared database
sqlite3 /data/<reponame>/shared.db

# This data persists even if the container is removed
```

## Common Tasks

### Running a Development Server

```bash
# Start server binding to all interfaces (not just localhost)
python -m http.server 8000 --bind 0.0.0.0

# For frameworks, ensure they bind to 0.0.0.0
flask run --host=0.0.0.0
npm run dev -- --host 0.0.0.0
```

### Connecting to Host Database

```python
# Python example
import psycopg2
conn = psycopg2.connect(
    host="host.docker.internal",  # NOT localhost
    port=5432,
    database="mydb",
    user="user",
    password="pass"
)
```

```javascript
// Node.js example
const { Client } = require('pg');
const client = new Client({
    host: 'host.docker.internal',  // NOT localhost
    port: 5432,
    database: 'mydb',
    user: 'user',
    password: 'pass'
});
```

### Making API Calls to Host

```bash
# If you have an API running on the host at port 8000
curl http://host.docker.internal:8000/api/endpoint

# With authentication
curl -H "Authorization: Bearer $TOKEN" \
     http://host.docker.internal:8000/api/data
```

### Installing Dependencies

```bash
# Python (using uv, which is pre-installed)
uv pip install package-name
uv sync  # If pyproject.toml exists

# Node.js
npm install package-name

# System packages (requires sudo)
sudo apt-get update && sudo apt-get install -y package-name
```

### Container Image (Dockerfile.dev)

Each repository can define its own container image by placing a `Dockerfile.dev` at the repo root. When present, `da run` builds from this file instead of da2's default Dockerfile. This lets each project own its complete environment definition — both the agent shell and project-specific dependencies.

A `Dockerfile.dev` is scaffolded automatically by `ddev new`. It includes the standard agent shell (Python, Node.js, Claude Code, Playwright, AWS CLI, etc.) plus a section for project-specific dependencies.

Projects that also deploy to remote infrastructure (EC2, etc.) can maintain a companion `Dockerfile` (prod) alongside `Dockerfile.dev`, sharing version pins via a `versions.env` file. See [Container Images](../container-images/README.md) for the full architecture.

If a repo has no `Dockerfile.dev`, da2's built-in Dockerfile is used as a fallback (legacy behavior).

### Per-Repo Startup Script

Repositories can include a `.da/startup.sh` script that runs automatically when the container starts. See [Startup Configuration — Per-Repo Startup Script](../startup-config/README.md#per-repo-startup-script-dastartupsh) for full details on writing and using startup scripts.

## AWS Access

AWS credentials are available in every DA container automatically — no flag needed.

### How to Verify AWS Access

```bash
# AWS credentials are always configured via the shared sidecar
aws sts get-caller-identity

# Or check the environment variable
echo $AWS_CONTAINER_CREDENTIALS_FULL_URI
# Expected: http://127.0.0.1:51679/creds
```

### How It Works

- A shared sidecar container (`da-aws-sidecar`) runs on the host at port `51679`
- A `socat` proxy in the container's entrypoint forwards `127.0.0.1:51679` to `host.docker.internal:51679`
- The `AWS_CONTAINER_CREDENTIALS_FULL_URI` env var points to the loopback proxy (`http://127.0.0.1:51679/creds`)
- No credential files or access keys exist inside the container — credentials are fetched on demand
- One sidecar serves all containers — no per-container networks or sidecars
- The sidecar caches credentials in memory; `da creds refresh` restarts it automatically to pick up new credentials

### Credential Expiry

STS credentials expire (typically ~1 hour). If AWS calls fail with authentication errors:
1. The credentials have likely expired
2. Ask the user to run `da creds refresh` on the host
3. The sidecar re-reads credentials on each request — no restart needed

## Gotchas and Tips

### Port Binding
When running servers, bind to `0.0.0.0`, not `localhost` or `127.0.0.1`:
```bash
# WRONG - only accessible inside container
python -m http.server 8000  # Defaults to 127.0.0.1

# CORRECT - accessible from host
python -m http.server 8000 --bind 0.0.0.0
```

**Accessible Ports**: Only ports **8000-8009** are exposed from the container. Use one of these ports when running development servers that need to be accessible from outside the container.

### Host port mapping — `localhost:8000` lies to you

Container ports `8000-8009` are published on the host at a different,
deterministic range (e.g. `23450-23459`) to avoid collisions between
simultaneously-running agents. **Inside the container, `localhost:8000`
is correct. From the host or another container, the URL is
`http://localhost:23450`** (or whatever this container's hashed range
is).

The agent should never quote a URL like `http://localhost:8000` to the
user. Translate first using any of:

```bash
# 1. Env var (cheapest — just arithmetic)
echo $((8000 + DA_HOST_PORT_OFFSET))

# 2. CLI helper
da-port 8000               # → 23450
da-port --url 8000         # → http://localhost:23450
da-port --url 8000 /api    # → http://localhost:23450/api
da-port --range            # → 23450-23459

# 3. JSON manifest (for programs)
cat /run/da/ports.json
```

All three share one source of truth, set in `docker-compose.yml` from
the host. Available env vars: `DA_HOST_PORT_BASE`, `DA_HOST_PORT_END`,
`DA_CONTAINER_PORT_BASE`, `DA_CONTAINER_PORT_END`, `DA_HOST_PORT_OFFSET`,
`DA_PUBLIC_HOST`. Full spec: [docs/container/da-port/README.md](../container/da-port/README.md).

### File Permissions
Files created in `/workspace/<reponame>` should have correct permissions since the container user (UID 1000) typically matches the host user.

### Git Safe Directory
The workspace is pre-configured as a safe directory. If you get ownership warnings:
```bash
git config --global --add safe.directory /workspace/<reponame>
```

### Large Files
Don't store large files in `/workspace/<reponame>` (they'll be in the git repo). Use `/data/<reponame>/` instead:
```bash
# Good - persistent but not in repo
wget -O /data/<reponame>/large-file.zip https://example.com/file.zip

# Bad - will bloat the repository
wget -O /workspace/<reponame>/large-file.zip https://example.com/file.zip
```

### Environment Variables
`/workspace/<reponame>/.env` is generated from the secrets this session is
granted (see [Credentials, Secrets, and Egress](#credentials-secrets-and-egress)):
```bash
# Source it to load variables
source /workspace/<reponame>/.env

# Or export specific variables
export $(grep -v '^#' /workspace/<reponame>/.env | xargs)
```
An empty or absent `.env` means nothing was granted — regenerate with
`da-secret env-file`, and if it is still empty, ask the operator for a grant.

## Troubleshooting

### "Connection refused" to localhost
Use `host.docker.internal` instead of `localhost`.

### Git operations fail
Git uses HTTPS + the `da-secret` credential helper, not SSH. Check the helper
is registered and answering:
```bash
git config --global --get credential.helper
# !/shared/bin/da-secret git-credential

printf 'protocol=https\nhost=github.com\n\n' | /shared/bin/da-secret git-credential get
# username=x-access-token / password=<credential-or-placeholder>
```
A `da2-injected:` placeholder for the password is expected on a governed host.
If the helper returns nothing at all, this session holds no git credential —
ask the operator to grant one.

### Permission denied
Most operations don't need sudo. If they do:
```bash
sudo apt-get install something
```

### Can't find a file from the host
The mounted host paths are `/workspace/<reponame>` (your repo), `/data/<reponame>`,
`/infra`, `/ref`, and `/shared`. Anything else needs an explicit
`.da/mounts.yaml` entry in your repo.

### Worktree git errors
If git commands fail with path errors, you might be in worktree mode and the source repo path isn't accessible. Check:
```bash
cat /workspace/<reponame>/.git  # If this is a file, you're in worktree mode
```
