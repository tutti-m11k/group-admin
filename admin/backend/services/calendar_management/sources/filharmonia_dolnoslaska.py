"""Źródło importu kalendarza: repertuar Filharmonii Dolnośląskiej.

Strona https://filharmoniadolnoslaska.pl/repertuar to Nuxt; dane wydarzeń z Contentful
są osadzone w `__NUXT_DATA__` (format devalue). `external_id` to `eventId` z Contentful
z datą, bo jeden wpis bywa grany kilka razy (np. poranki o 10:00 i 12:00); po nim
ponowny import rozpoznaje wydarzenia już zapisane w sezonie.

Migawka do seedu demo (`data/filharmonia_dolnoslaska.json`) odświeża się poleceniem:

    cd admin/backend && python -m services.calendar_management.sources.filharmonia_dolnoslaska
"""

from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

SOURCE = "filharmonia_dolnoslaska"
SOURCE_URL = "https://filharmoniadolnoslaska.pl/repertuar"
HOSTS = {"filharmoniadolnoslaska.pl", "www.filharmoniadolnoslaska.pl"}
SNAPSHOT_PATH = Path(__file__).parent / "data" / f"{SOURCE}.json"
MAX_BYTES = 5 * 1024 * 1024

HOME_ADDRESS = {"address": "ul. Józefa Piłsudskiego 60", "postal_code": "58-500", "city": "Jelenia Góra"}
VENUES = {
    "Sala koncertowa im. Stefana Strahla": {"place_kind": "on_site", **HOME_ADDRESS},
    "Sala kameralna": {"place_kind": "on_site", **HOME_ADDRESS},
    "Zdrojowy Teatr Animacji": {
        "place_kind": "away",
        "address": "Park Zdrojowy 1",
        "postal_code": "58-560",
        "city": "Jelenia Góra",
    },
}
WRAPPERS = {"Reactive", "ShallowReactive", "Ref", "ShallowRef", "EmptyRef"}


def _payload(html: str) -> list:
    match = re.search(r'<script type="application/json"[^>]*id="__NUXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not match:
        raise ValueError("Brak __NUXT_DATA__ na stronie repertuaru")
    return json.loads(match.group(1))


def _resolver(data: list):
    memo: dict[int, object] = {}

    def resolve(index):
        if not isinstance(index, int):
            return index
        if index in memo:
            return memo[index]
        value = data[index]
        if isinstance(value, list):
            if value and isinstance(value[0], str) and value[0] in WRAPPERS:
                out = resolve(value[1]) if len(value) > 1 else None
            elif value and value[0] == "Set":
                out = [resolve(item) for item in value[1:]]
            else:
                out = [resolve(item) for item in value]
        elif isinstance(value, dict):
            out = {key: resolve(item) for key, item in value.items()}
        else:
            out = value
        memo[index] = out
        return out

    return resolve


def _text_nodes(rich: dict | None):
    for paragraph in (rich or {}).get("content") or []:
        yield [node for node in paragraph.get("content") or [] if node.get("nodeType") == "text"]


def _is_bold(node: dict) -> bool:
    return any(mark.get("type") == "bold" for mark in node.get("marks") or [])


def _clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip(" –-")


def _program(rich: dict | None) -> list[dict]:
    """Pogrubiony tekst to kompozytor, reszta do następnego pogrubienia to tytuł utworu."""
    items: list[dict] = []
    for nodes in _text_nodes(rich):
        for node in nodes:
            if _is_bold(node):
                items.append({"composer": node["value"], "title": ""})
            elif items:
                items[-1]["title"] += node["value"]
            elif node["value"].strip():
                items.append({"composer": "", "title": node["value"]})
    return [
        {"composer": _clean(item["composer"]), "title": _clean(item["title"])}
        for item in items
        if _clean(item["composer"]) or _clean(item["title"])
    ]


def _performers(rich: dict | None) -> list[dict]:
    performers = []
    for nodes in _text_nodes(rich):
        name = _clean("".join(node["value"] for node in nodes if _is_bold(node)))
        role = _clean("".join(node["value"] for node in nodes if not _is_bold(node)))
        if name:
            performers.append({"name": name, "role": role or None})
    return performers


def parse(html: str) -> list[dict]:
    data = _payload(html)
    resolve = _resolver(data)
    events: dict[str, dict] = {}
    for index, value in enumerate(data):
        if not (isinstance(value, dict) and "eventTitle" in value and "eventDate" in value):
            continue
        row = resolve(index)
        room = row.get("eventRoom")
        performers = _performers(row.get("performers"))
        event = {
            "external_id": f"{row.get('eventId') or row.get('eventTitle')}@{row.get('eventDate')}",
            "title": _clean(row.get("eventTitle") or ""),
            "starts_at": row.get("eventDate"),
            "series": row.get("eventType"),
            "room": room,
            **VENUES.get(room, {"place_kind": None, "address": None, "postal_code": None, "city": None}),
            "orchestra": any("Orkiestra" in performer["name"] for performer in performers),
            "performers": performers,
            "program": _program(row.get("repertoire")),
        }
        events[event["external_id"]] = event
    return sorted(events.values(), key=lambda event: event["starts_at"])


def ensure_allowed(url: str) -> None:
    """Tylko https i hosty tego parsera. Inny adres nie jest pobierany."""
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or host not in HOSTS:
        raise ValueError("Ta strona nie ma parsera. Użyj Excela.")


def fetch(url: str = SOURCE_URL) -> list[dict]:
    ensure_allowed(url)
    request = urllib.request.Request(url, headers={"User-Agent": "GroupAdmin calendar import"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return parse(response.read(MAX_BYTES).decode("utf-8"))


def _rich(paragraphs: list[list[dict]]) -> dict:
    return {"content": [{"content": nodes} for nodes in paragraphs]}


def events_to_html(events: list[dict]) -> str:
    """HTML z `__NUXT_DATA__` odwzorowujący wiersze parsera. Służy testom bez sieci."""
    payload = []
    for event in events:
        event_id, _, event_date = event["external_id"].partition("@")
        program = []
        for item in event.get("program") or []:
            nodes = []
            if item.get("composer"):
                nodes.append({"nodeType": "text", "value": item["composer"], "marks": [{"type": "bold"}]})
            if item.get("title"):
                nodes.append({"nodeType": "text", "value": " " + item["title"], "marks": []})
            if nodes:
                program.append(nodes)
        performers = []
        for person in event.get("performers") or []:
            nodes = [{"nodeType": "text", "value": person["name"], "marks": [{"type": "bold"}]}]
            if person.get("role"):
                nodes.append({"nodeType": "text", "value": " " + person["role"], "marks": []})
            performers.append(nodes)
        payload.append(
            {
                "eventId": event_id,
                "eventDate": event_date,
                "eventTitle": event["title"],
                "eventType": event.get("series"),
                "eventRoom": event.get("room"),
                "repertoire": _rich(program),
                "performers": _rich(performers),
            }
        )
    return f'<script type="application/json" id="__NUXT_DATA__">{json.dumps(payload, ensure_ascii=False)}</script>'


def load_snapshot() -> list[dict]:
    return json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))["events"]


if __name__ == "__main__":
    rows = fetch()
    SNAPSHOT_PATH.parent.mkdir(exist_ok=True)
    SNAPSHOT_PATH.write_text(
        json.dumps({"source": SOURCE_URL, "events": rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Zapisano {len(rows)} wydarzeń do {SNAPSHOT_PATH}")
