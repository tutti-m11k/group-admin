from utils.helpers import normalize_email, normalize_facility_code


def test_normalize_email_strips_and_lowercases():
    assert normalize_email("  Foo.Bar@Example.Com  ") == "foo.bar@example.com"


def test_normalize_facility_code_uppercases():
    assert normalize_facility_code(" fc-001 ") == "FC-001"

