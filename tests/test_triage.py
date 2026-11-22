from email_worker import triage


def msg(mid, frm, direction="inbound", received_at="2026-06-25T00:00:00Z",
        annotations=None, subject="s"):
    return {
        "id": mid,
        "from": frm,
        "subject": subject,
        "annotations": annotations or {},
        "metadata": {"direction": direction, "received_at": received_at},
    }


def test_keeps_plain_inbound():
    msgs = [msg("a", "jordan@customer.example")]
    pending = triage.select_pending(msgs, processed_ids=set(),
                                    self_address="worker@workers.local")
    assert [m["id"] for m in pending] == ["a"]


def test_drops_outbound():
    msgs = [msg("a", "x@y.example", direction="outbound")]
    assert triage.select_pending(msgs, set(), "me@workers.local") == []


def test_drops_self_sent():
    msgs = [msg("a", "worker@workers.local")]
    assert triage.select_pending(msgs, set(), "worker@workers.local") == []


def test_drops_automated_senders():
    for addr in ["no-reply@x.example", "noreply@x.example",
                 "do-not-reply@x.example", "mailer-daemon@x.example"]:
        assert triage.select_pending([msg("a", addr)], set(), "me@workers.local") == []


def test_drops_already_read_annotation():
    msgs = [msg("a", "x@y.example", annotations={"email-worker.read": "true"})]
    assert triage.select_pending(msgs, set(), "me@workers.local") == []


def test_drops_ledgered_ids():
    msgs = [msg("a", "x@y.example")]
    assert triage.select_pending(msgs, {"a"}, "me@workers.local") == []


def test_admin_sorts_first_then_fifo():
    msgs = [
        msg("late", "z@customer.example", received_at="2026-06-25T03:00:00Z"),
        msg("early", "y@customer.example", received_at="2026-06-25T01:00:00Z"),
        msg("admin", "admin@workers.local", received_at="2026-06-25T05:00:00Z"),
    ]
    pending = triage.select_pending(msgs, set(), "me@workers.local")
    assert [m["id"] for m in pending] == ["admin", "early", "late"]
