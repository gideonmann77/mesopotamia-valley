from email_worker.ledger import Ledger


def test_empty_when_absent(tmp_path):
    led = Ledger(str(tmp_path / "nope" / "processed.jsonl"))
    assert led.processed_ids() == set()
    assert led.entries() == []


def test_append_and_read(tmp_path):
    led = Ledger(str(tmp_path / "processed.jsonl"))
    led.append({"id": "a", "from": "x@y.example", "class": "task",
                "disposition": "done", "reply_id": "r1", "ts": "t"})
    led.append({"id": "b", "from": "z@y.example", "class": "noise",
                "disposition": "ignored", "reply_id": None, "ts": "t"})
    assert led.processed_ids() == {"a", "b"}
    assert len(led.entries()) == 2


def test_tolerates_blank_and_corrupt_lines(tmp_path):
    p = tmp_path / "processed.jsonl"
    p.write_text('{"id": "a"}\n\n   \nnot json\n{"id": "b"}\n')
    led = Ledger(str(p))
    assert led.processed_ids() == {"a", "b"}


def test_append_is_durable_across_instances(tmp_path):
    path = str(tmp_path / "processed.jsonl")
    Ledger(path).append({"id": "a", "ts": "t"})
    assert "a" in Ledger(path).processed_ids()


# --- ledger path: one per Worker when the repo backs several ---------------

def _fake_repo(tmp_path, monkeypatch, multi: bool):
    """Point the ledger module's repo root at a scratch repo named `team`."""
    from email_worker import ledger as L
    root = tmp_path / "team"
    (root / "src" / "email_worker").mkdir(parents=True)
    if multi:
        (root / ".da" / "workers").mkdir(parents=True)
    monkeypatch.setattr(L, "__file__", str(root / "src" / "email_worker" / "ledger.py"))
    for var in ("EMAIL_WORKER_LEDGER", "EMAIL_WORKER_REPO", "EMAIL_WORKER_ID", "DA_WORKER_ID"):
        monkeypatch.delenv(var, raising=False)
    return L


def test_single_worker_repo_ledger_path_is_unchanged(tmp_path, monkeypatch):
    L = _fake_repo(tmp_path, monkeypatch, multi=False)
    monkeypatch.setenv("DA_WORKER_ID", "ceo")      # ignored: not a multi repo
    assert L.default_ledger_path() == "/data/team/email-worker/processed.jsonl"


def test_multi_worker_repo_keys_ledger_on_worker_id(tmp_path, monkeypatch):
    L = _fake_repo(tmp_path, monkeypatch, multi=True)
    monkeypatch.setenv("DA_WORKER_ID", "ceo")
    assert L.default_ledger_path() == "/data/team/email-worker/ceo/processed.jsonl"
    monkeypatch.setenv("DA_WORKER_ID", "ciso")
    assert L.default_ledger_path() == "/data/team/email-worker/ciso/processed.jsonl"


def test_multi_worker_repo_without_identity_falls_back_to_shared_path(tmp_path, monkeypatch):
    L = _fake_repo(tmp_path, monkeypatch, multi=True)
    assert L.default_ledger_path() == "/data/team/email-worker/processed.jsonl"


def test_explicit_ledger_env_still_wins(tmp_path, monkeypatch):
    L = _fake_repo(tmp_path, monkeypatch, multi=True)
    monkeypatch.setenv("DA_WORKER_ID", "ceo")
    monkeypatch.setenv("EMAIL_WORKER_LEDGER", "/x/y.jsonl")
    assert L.default_ledger_path() == "/x/y.jsonl"
