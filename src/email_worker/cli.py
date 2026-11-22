"""Deterministic mechanics CLI for the email-worker skill.

The skill (``.claude/skills/email-worker/SKILL.md``) supplies the judgment —
classify, decide, do the real work, write the reply text. This CLI supplies the
mechanics that must be exact and idempotent: which mail is still pending, sending
a reply, and recording handled-state in BOTH stores (annotations + ledger).

Usage:
    email-worker whoami
    email-worker list-pending [--json]
    email-worker show <id>
    email-worker reply --in-reply-to <id> --body <text> [--subject <s>]
    email-worker record <id> --class <c> --disposition <d> [--reply-id <rid>]
    email-worker summary
"""

import argparse
import json
import os
import sys

from .carapost import Carapost, normalize_reply_subject
from .ledger import Ledger
from . import triage


def _ledger():
    # Ledger() defaults to /data/<reponame>/… (EMAIL_WORKER_LEDGER overrides).
    return Ledger()


def _require_configured(cp):
    if not cp.configured():
        sys.stderr.write(
            "carapost not configured: CARAPOST_ADDRESS / CARAPOST_TOKEN / "
            "CARAPOST_URL are not all set. This worker has no usable mailbox.\n")
        raise SystemExit(2)


def _brief(m):
    return {
        "id": m.get("id"),
        "from": m.get("from"),
        "subject": m.get("subject"),
        "received_at": (m.get("metadata") or {}).get("received_at"),
        "annotations": m.get("annotations") or {},
    }


def cmd_whoami(args, cp, led):
    _require_configured(cp)
    inbox_id = cp.inbox_id()
    msgs = cp.messages(inbox_id)
    processed = led.processed_ids()
    pending = triage.select_pending(msgs, processed, cp.address)
    out = {
        "address": cp.address,
        "inbox_id": inbox_id,
        "annotations_available": cp.annotations_available(),
        "inbound_total": sum(1 for m in msgs if triage.is_inbound(m)),
        "pending": len(pending),
        "processed": len(processed),
        "ledger_path": led.path,
    }
    print(json.dumps(out, indent=2))


def cmd_list_pending(args, cp, led):
    _require_configured(cp)
    msgs = cp.messages()
    pending = triage.select_pending(msgs, led.processed_ids(), cp.address)
    brief = [_brief(m) for m in pending]
    if args.json:
        print(json.dumps(brief, indent=2))
    else:
        if not brief:
            print("(no pending messages)")
        for m in brief:
            print("%s  %-32s  %s" % (m["id"], m["from"], m["subject"]))


def cmd_show(args, cp, led):
    _require_configured(cp)
    print(json.dumps(cp.get(args.id), indent=2))


def cmd_reply(args, cp, led):
    _require_configured(cp)
    src = cp.get(args.in_reply_to)
    if src is None:
        sys.stderr.write("no such message: %s\n" % args.in_reply_to)
        raise SystemExit(1)
    to = src.get("from")
    subject = args.subject or normalize_reply_subject(src.get("subject"))
    resp = cp.send(to, subject, args.body, in_reply_to=args.in_reply_to)
    reply_id = cp.sent_id(resp, subject)
    transport_id = (resp or {}).get("message_id")
    print(json.dumps({"to": to, "subject": subject, "reply_id": reply_id,
                      "transport_id": transport_id,
                      "resolved": reply_id is not None}, indent=2))


def cmd_send(args, cp, led):
    _require_configured(cp)
    resp = cp.send(args.to, args.subject, args.body)
    message_id = cp.sent_id(resp, args.subject)
    print(json.dumps({"to": args.to, "subject": args.subject,
                      "message_id": message_id,
                      "transport_id": (resp or {}).get("message_id"),
                      "resolved": message_id is not None}, indent=2))


def cmd_escalate(args, cp, led):
    """Send a summary to the operator when a request hits a safety boundary."""
    _require_configured(cp)
    subject = args.subject or "[escalation] needs operator action"
    resp = cp.send("admin@workers.local", subject, args.body)
    print(json.dumps({"to": "admin@workers.local", "subject": subject,
                      "message_id": cp.sent_id(resp, subject),
                      "transport_id": (resp or {}).get("message_id")}, indent=2))


def cmd_record(args, cp, led):
    _require_configured(cp)
    src = cp.get(args.id)
    entry = {
        "id": args.id,
        "from": (src or {}).get("from"),
        "subject": (src or {}).get("subject"),
        "class": getattr(args, "class"),
        "disposition": args.disposition,
        "reply_id": args.reply_id,
        "ts": (src or {}).get("metadata", {}).get("received_at"),
    }
    # Ledger first: it is the idempotency floor. Even if the annotation write
    # below fails, the message will not be re-actioned.
    led.append(entry)
    annotated = False
    if cp.annotations_available(args.id):
        mapping = {
            "email-worker.read": "true",
            "email-worker.class": getattr(args, "class"),
            "email-worker.disposition": args.disposition,
        }
        if args.reply_id:
            mapping["email-worker.reply-id"] = args.reply_id
        cp.set_annotations(args.id, mapping)
        annotated = True
    print(json.dumps({"recorded": args.id, "annotated": annotated,
                      "ledger_path": led.path}, indent=2))


def cmd_summary(args, cp, led):
    entries = led.entries()
    by_class, by_disp = {}, {}
    for e in entries:
        by_class[e.get("class")] = by_class.get(e.get("class"), 0) + 1
        by_disp[e.get("disposition")] = by_disp.get(e.get("disposition"), 0) + 1
    print(json.dumps({"processed": len(entries), "by_class": by_class,
                      "by_disposition": by_disp}, indent=2))


def build_parser():
    p = argparse.ArgumentParser(prog="email-worker")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("whoami").set_defaults(func=cmd_whoami)

    lp = sub.add_parser("list-pending")
    lp.add_argument("--json", action="store_true")
    lp.set_defaults(func=cmd_list_pending)

    sh = sub.add_parser("show")
    sh.add_argument("id")
    sh.set_defaults(func=cmd_show)

    rp = sub.add_parser("reply")
    rp.add_argument("--in-reply-to", required=True, dest="in_reply_to")
    rp.add_argument("--body", required=True)
    rp.add_argument("--subject", default=None)
    rp.set_defaults(func=cmd_reply)

    sd = sub.add_parser("send")
    sd.add_argument("--to", required=True)
    sd.add_argument("--subject", required=True)
    sd.add_argument("--body", required=True)
    sd.set_defaults(func=cmd_send)

    es = sub.add_parser("escalate")
    es.add_argument("--body", required=True)
    es.add_argument("--subject", default=None)
    es.set_defaults(func=cmd_escalate)

    rc = sub.add_parser("record")
    rc.add_argument("id")
    rc.add_argument("--class", required=True, dest="class")
    rc.add_argument("--disposition", required=True)
    rc.add_argument("--reply-id", default=None, dest="reply_id")
    rc.set_defaults(func=cmd_record)

    sub.add_parser("summary").set_defaults(func=cmd_summary)
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    cp = Carapost()
    led = _ledger()
    args.func(args, cp, led)


if __name__ == "__main__":
    main()
