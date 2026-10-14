from utils.helpers import normalize_email, normalize_facility_code


def test_normalize_email():
    assert normalize_email("  Foo@Example.Com ") == "foo@example.com"


def test_normalize_facility_code():
    assert normalize_facility_code("  fc-002 ") == "FC-002"
