"""Przygotowuje dane do integration_test/contract_acceptance_test.dart.

Generuje umowę z szablonu organizacji dla angażu demo i wysyła ją wykonawcy.
Uruchamiaj WYŁĄCZNIE na własnej instancji API z seedem scenariuszy (nie na
wspólnym dockerze — skrypt zmienia dane demo):

    python tool/e2e_prepare_contract.py --api http://localhost:8150

Wypisuje JSON z id umowy, wersją i szablonem. Wymaga pakietu ``requests``.
"""
import argparse
import json
import sys

import requests

ORG_LEGAL_DATA = {
    # Dane testowe; NIP z poprawną sumą kontrolną.
    "legal_name": "Demo Filharmonia sp. z o.o.",
    "tax_id": "5260250995",
    "address_line": "ul. Testowa 1",
    "postal_code": "50-001",
    "city": "Wrocław",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api", default="http://localhost:8150")
    parser.add_argument("--admin-email", default="demo.admin@groupadmin.pl")
    parser.add_argument("--admin-password", default="demo-admin-change-me")
    parser.add_argument("--organization-slug", default="demo-filharmonia")
    parser.add_argument("--engagement-id", type=int, default=1, help="angaż demo.user@groupadmin.pl (Koncert symfoniczny — demo)")
    parser.add_argument("--template-name", default="Umowa o dzieło", help="początek nazwy szablonu organizacji")
    parser.add_argument("--performer-email", default="demo.user@groupadmin.pl")
    parser.add_argument("--performer-password", default="demo-user-change-me")
    parser.add_argument("--verify", action="store_true", help="po E2E: sprawdź status accepted i pobierz PDF jako wykonawca")
    args = parser.parse_args()

    def call(method: str, path: str, **kwargs):
        response = requests.request(method, f"{args.api}{path}", timeout=30, **kwargs)
        if response.status_code >= 400:
            print(f"{method} {path} -> {response.status_code}: {response.text}", file=sys.stderr)
            response.raise_for_status()
        return response.json()

    if args.verify:
        return verify(args, call)

    token = call("POST", "/admin/login", json={"email": args.admin_email, "password": args.admin_password})["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    organization = next(o for o in call("GET", "/admin/workforce/organizations", headers=headers) if o["slug"] == args.organization_slug)
    call("PUT", f"/admin/workforce/organizations/{organization['id']}", headers=headers, json={"name": organization["name"], "slug": organization["slug"], **ORG_LEGAL_DATA})

    # Pierwszy GET zakłada szablony startowe organizacji.
    templates = call("GET", f"/admin/workforce/organizations/{organization['id']}/contract-templates", headers=headers)
    template = next(t for t in templates if t["name"].startswith(args.template_name))

    contract = call("POST", f"/admin/workforce/engagements/{args.engagement_id}/contract", headers=headers, json={"template_id": template["id"]})
    contract = call("POST", f"/admin/workforce/contracts/{contract['id']}/send", headers=headers)
    print(json.dumps({
        "contract_id": contract["id"],
        "version": contract["version"],
        "status": contract["status"],
        "template_id": contract.get("template_id"),
        "template_version": contract.get("template_version"),
        "content_chars": len(contract["content"]),
    }, ensure_ascii=False))
    return 0


def verify(args, call) -> int:
    token = call("POST", "/users/login", json={"email": args.performer_email, "password": args.performer_password})["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    engagement = next(e for e in call("GET", "/users/workforce/engagements", headers=headers) if e["id"] == args.engagement_id)
    contract = call("GET", f"/users/workforce/contracts/{engagement['contract_id']}", headers=headers)
    pdf = requests.get(f"{args.api}/users/workforce/contracts/{contract['id']}/download", headers=headers, timeout=30)
    result = {
        "contract_id": contract["id"],
        "status": contract["status"],
        "accepted_by_name": contract.get("accepted_by_name"),
        "template_id": contract.get("template_id"),
        "pdf_status": pdf.status_code,
        "pdf_content_type": pdf.headers.get("content-type"),
        "pdf_is_pdf": pdf.content[:5] == b"%PDF-",
        "pdf_bytes": len(pdf.content),
    }
    print(json.dumps(result, ensure_ascii=False))
    ok = contract["status"] == "accepted" and pdf.status_code == 200 and result["pdf_is_pdf"]
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
