from email_worker.carapost import normalize_reply_subject


def test_prefixes_re():
    assert normalize_reply_subject("Invoice due") == "Re: Invoice due"


def test_reply_prefix_is_idempotent():
    assert normalize_reply_subject("Re: Invoice due") == "Re: Invoice due"
    assert normalize_reply_subject("RE: Invoice due") == "RE: Invoice due"
    assert normalize_reply_subject("re: Invoice due") == "re: Invoice due"


def test_handles_empty_subject():
    assert normalize_reply_subject("") == "Re:"
    assert normalize_reply_subject(None) == "Re:"
