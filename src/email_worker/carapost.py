"""Minimal stdlib carapost HTTP client (no third-party deps).

Wraps exactly the routes the email-worker skill needs. Identity comes from the
injected ``CARAPOST_*`` env vars. Send uses a generous timeout because local SMTP
delivery is synchronous and can take ~10s.
"""

import json
import os
import urllib.error
import urllib.request


def normalize_reply_subject(subject):
    """Prefix ``Re:`` unless the subject already starts with one (idempotent)."""
    s = (subject or "").strip()
    if not s:
        return "Re:"
    if s[:3].lower() == "re:":
        return s
    return "Re: " + s


class CarapostError(RuntimeError):
    pass


class Carapost:
    def __init__(self, url=None, token=None, address=None, timeout=30):
        self.url = (url or os.environ.get("CARAPOST_URL", "")).rstrip("/")
        self.token = token or os.environ.get("CARAPOST_TOKEN", "")
        self.address = address or os.environ.get("CARAPOST_ADDRESS", "")
        self.timeout = timeout

    # -- low level -----------------------------------------------------------
    def _req(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.url + path, data=data, method=method)
        req.add_header("Authorization", "Bearer " + self.token)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        with urllib.request.urlopen(req, timeout=self.timeout) as r:
            raw = r.read().decode()
            return json.loads(raw) if raw.strip() else None

    def configured(self):
        return bool(self.url and self.token and self.address)

    # -- mail ----------------------------------------------------------------
    def inbox_id(self):
        boxes = self._req("GET", "/inboxes")
        if not boxes:
            raise CarapostError("no inbox returned for this token")
        return boxes[0]["id"]

    def messages(self, inbox_id=None):
        inbox_id = inbox_id or self.inbox_id()
        return self._req("GET", "/inboxes/%s/messages" % inbox_id) or []

    def get(self, message_id):
        return self._req("GET", "/messages/%s" % message_id)


    def resolve_outbound(self, subject, inbox_id=None):
        """Locate a just-sent message in the outbound listing; its id or None.

        Fallback for servers whose send response carries no ``sent_copy_id``.
        Subjects repeat (e.g. "assignment <date>" goes out every cycle), so
        the newest match is the one just sent. Returns None rather than
        guessing: an absent id is honest, a wrong one is not.
        """
        inbox_id = inbox_id or self.inbox_id()
        rows = self._req(
            "GET",
            "/inboxes/%s/messages?direction=outbound&order=desc&limit=100"
            % inbox_id,
        ) or []
        matches = [m for m in rows if (m.get("subject") or "") == subject]
        if not matches:
            return None
        matches.sort(key=lambda m: (m.get("metadata") or {}).get("sent_at", ""),
                     reverse=True)
        return matches[0].get("id")

    def sent_id(self, resp, subject, inbox_id=None):
        """The RETRIEVABLE id of a message we just sent, or None (ceo #1).

        ``POST /messages/send`` answers with a transport id that
        ``GET /messages/{id}`` 404s on, forever. Newer carapost servers also
        return ``sent_copy_id`` -- the sender's stored outbound copy, the
        durable receipt -- so prefer that. On servers that predate it, fall
        back to locating the message in the outbound listing by subject.
        Never return the bare transport id: an id that cannot be dereferenced
        passes every shape check while proving nothing (growth #14).
        """
        sid = (resp or {}).get("sent_copy_id")
        if sid:
            return sid
        return self.resolve_outbound(subject, inbox_id)

    def send(self, to, subject, text, in_reply_to=None):
        """Send a message. `in_reply_to` is the id of the stored message
        this one answers: carapost threads the reply onto it (In-Reply-To
        and References); a core that predates the field ignores it."""
        to_list = [to] if isinstance(to, str) else list(to)
        body = {"to": to_list, "subject": subject, "body": {"text": text}}
        if in_reply_to:
            body["in_reply_to"] = in_reply_to
        return self._req("POST", "/messages/send", body)

    # -- annotations ---------------------------------------------------------
    def get_annotations(self, message_id):
        return self._req("GET", "/messages/%s/annotations" % message_id)

    def set_annotations(self, message_id, mapping):
        """Bulk set/clear via PATCH (a null value clears that key)."""
        return self._req("PATCH", "/messages/%s/annotations" % message_id,
                         {"annotations": mapping})

    def annotations_available(self, sample_message_id=None):
        """Probe once: GET annotations on one of our own messages.

        Returns True on 200, False on 404 (route absent → ledger-only mode).
        """
        mid = sample_message_id
        if mid is None:
            msgs = self.messages()
            if not msgs:
                return True  # nothing to probe; assume the documented contract
            mid = msgs[0]["id"]
        try:
            self.get_annotations(mid)
            return True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
            raise
