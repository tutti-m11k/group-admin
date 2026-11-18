"""Logowanie z okna „Authorize” w /docs: OAuth2 wysyła formularz, a nie JSON."""

from fastapi.testclient import TestClient

from main import app
from scripts.seed_demo_filharmonia import ADMIN_PASSWORD, EMAIL_DOMAIN, USER_PASSWORD, seed_demo_filharmonia

client = TestClient(app)


def _form_login(path: str, username: str, password: str):
    return client.post(path, data={"grant_type": "password", "username": username, "password": password})


def test_panel_and_app_form_login_return_bearer_tokens():
    seed_demo_filharmonia()

    panel = _form_login("/admin/login/form", f"inspektor@{EMAIL_DOMAIN}", ADMIN_PASSWORD)
    assert panel.status_code == 200, panel.text
    assert panel.json()["token_type"] == "bearer"
    headers = {"Authorization": f"Bearer {panel.json()['access_token']}"}
    assert client.get("/admin/seasons", headers=headers).status_code == 200

    app_login = _form_login("/users/login/form", f"muzyk@{EMAIL_DOMAIN}", USER_PASSWORD)
    assert app_login.status_code == 200, app_login.text
    headers = {"Authorization": f"Bearer {app_login.json()['access_token']}"}
    assert client.get("/users/institution/me", headers=headers).status_code == 200

    assert _form_login("/admin/login/form", f"inspektor@{EMAIL_DOMAIN}", "zle-haslo").status_code == 401
    invalid = _form_login("/admin/login/form", "nie-email", "x")
    assert invalid.status_code == 422 and invalid.json()["detail"] == "Podaj poprawny e-mail i hasło."


def test_docs_have_separate_panel_and_app_schemes():
    schemes = client.get("/openapi.json").json()["components"]["securitySchemes"]
    assert {name: scheme["flows"]["password"]["tokenUrl"] for name, scheme in schemes.items()} == {
        "Panel": "/admin/login/form",
        "Aplikacja": "/users/login/form",
    }
