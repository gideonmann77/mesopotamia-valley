"""Durable processed-message ledger (append-only JSONL).

This is the idempotency floor and audit trail from design §6. It lives under
``/data/<reponame>/`` — the only path that survives container restarts (see
``docs/reference/devcontainer.md``) — so a message handled in one run is never
re-actioned in the next, even if an annotation write was lost. One JSON object
per line:

    {"id", "from", "subject", "class", "disposition", "reply_id", "ts"}
"""

import json
import os


def _repo_root():
    """The repo root — three dirs above this file
    (``<repo>/src/email_worker/ledger.py``) — so paths are correct regardless
    of the caller's working directory."""
    here = os.path.abspath(__file__)
    return os.path.dirname(os.path.dirname(os.path.dirname(here)))


def _repo_name():
    """The ``<reponame>`` used for ``/data/<reponame>`` and
    ``/workspace/<reponame>`` (see ``docs/reference/devcontainer.md``).
    ``EMAIL_WORKER_REPO`` overrides for tests or odd layouts."""
    name = os.environ.get("EMAIL_WORKER_REPO")
    if name:
        return name
    return os.path.basename(_repo_root())


def _worker_subdir():
    """The per-Worker ledger directory for a repo that backs **several**
    Workers (it ships ``.da/workers/``): the launched Worker's id, which the
    host injects as ``DA_WORKER_ID``. Each Worker then keeps its own
    handled-state under ``/data/<reponame>/email-worker/<id>/`` instead of
    sharing one ledger. ``""`` for a single-Worker repo, so its ledger path is
    unchanged. ``EMAIL_WORKER_ID`` overrides for tests."""
    explicit = os.environ.get("EMAIL_WORKER_ID")
    if explicit is not None:
        return explicit
    if not os.path.isdir(os.path.join(_repo_root(), ".da", "workers")):
        return ""
    return os.environ.get("DA_WORKER_ID", "")


def default_ledger_path():
    """Durable ledger path. ``EMAIL_WORKER_LEDGER`` overrides; otherwise
    ``/data/<reponame>/email-worker/processed.jsonl``, or, in a repo that
    backs several Workers, ``/data/<reponame>/email-worker/<worker-id>/processed.jsonl``."""
    explicit = os.environ.get("EMAIL_WORKER_LEDGER")
    if explicit:
        return explicit
    sub = _worker_subdir()
    if sub:
        return "/data/%s/email-worker/%s/processed.jsonl" % (_repo_name(), sub)
    return "/data/%s/email-worker/processed.jsonl" % _repo_name()


class Ledger:
    def __init__(self, path=None):
        self.path = path or default_ledger_path()

    def _iter_raw(self):
        if not os.path.exists(self.path):
            return
        with open(self.path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    yield json.loads(line)
                except json.JSONDecodeError:
                    # A torn/garbage line never masks a real id below it.
                    continue

    def entries(self):
        return list(self._iter_raw())

    def processed_ids(self):
        return {e["id"] for e in self._iter_raw() if isinstance(e, dict) and "id" in e}

    def append(self, entry):
        parent = os.path.dirname(self.path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        with open(self.path, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, sort_keys=True) + "\n")
