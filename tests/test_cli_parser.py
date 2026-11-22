import pytest

from email_worker import cli


def parse(argv):
    return cli.build_parser().parse_args(argv)


def test_record_maps_class_and_reply_id():
    ns = parse(["record", "m1", "--class", "question",
                "--disposition", "answered", "--reply-id", "r9"])
    assert getattr(ns, "class") == "question"
    assert ns.disposition == "answered"
    assert ns.reply_id == "r9"


def test_reply_requires_in_reply_to_and_body():
    ns = parse(["reply", "--in-reply-to", "m1", "--body", "hi"])
    assert ns.in_reply_to == "m1" and ns.body == "hi"
    with pytest.raises(SystemExit):
        parse(["reply", "--body", "hi"])  # missing --in-reply-to


def test_send_and_escalate():
    ns = parse(["send", "--to", "a@workers.local", "--subject", "s", "--body", "b"])
    assert ns.to == "a@workers.local" and ns.func is cli.cmd_send
    es = parse(["escalate", "--body", "help"])
    assert es.func is cli.cmd_escalate and es.subject is None
