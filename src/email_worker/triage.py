"""Pure selection logic for the email-worker inbox poll.

No I/O — given a list of carapost messages and the set of already-processed ids,
decide which inbound messages still need handling and in what order. Keeping this
free of network/file effects makes it unit-testable and keeps the idempotency
rule (skip if annotated read OR present in the ledger) in one obvious place.
"""

READ_ANNOTATION = "email-worker.read"

# Local-parts that indicate an automated / unattended sender we must never
# reply to (loop-avoidance, design §4).
AUTOMATED_PREFIXES = (
    "no-reply", "noreply", "do-not-reply", "donotreply",
    "mailer-daemon", "postmaster",
)


def is_inbound(m):
    return (m.get("metadata") or {}).get("direction") == "inbound"


def sender(m):
    return (m.get("from") or "").strip().lower()


def is_automated(addr):
    local = (addr or "").split("@", 1)[0].lower()
    return any(local == p or local.startswith(p) for p in AUTOMATED_PREFIXES)


def is_read(m):
    return (m.get("annotations") or {}).get(READ_ANNOTATION) == "true"


def _order_key(m):
    # admin first, then oldest-first FIFO by received_at.
    admin = 0 if sender(m) == "admin@workers.local" else 1
    ts = (m.get("metadata") or {}).get("received_at", "")
    return (admin, ts)


def select_pending(messages, processed_ids, self_address=""):
    """Return the inbound messages still needing handling, ordered for the loop.

    Skip rule (the idempotency floor): drop anything that is not inbound, is from
    ourselves or an automated sender, is annotated ``email-worker.read=true``, or
    whose id is already in ``processed_ids``.
    """
    self_address = (self_address or "").strip().lower()
    pending = []
    for m in messages:
        if not is_inbound(m):
            continue
        frm = sender(m)
        if self_address and frm == self_address:
            continue
        if is_automated(frm):
            continue
        if is_read(m):
            continue
        if m.get("id") in processed_ids:
            continue
        pending.append(m)
    pending.sort(key=_order_key)
    return pending
