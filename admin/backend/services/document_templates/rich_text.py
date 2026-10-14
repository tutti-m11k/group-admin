"""Bezpieczny podzbiór Markdown dla szablonów dokumentów.

Obsługiwane: nagłówki ``#``-``###``, akapity (pojedynczy enter = nowa linia), listy ``-``/``*``
i ``1.``, linia pozioma ``---``, ``**pogrubienie**`` i ``*kursywa*``; ``\\*`` daje dosłowną gwiazdkę.
Wszystko inne jest zwykłym tekstem. HTML powstaje wyłącznie z tej struktury, a każdy tekst jest
escapowany, więc wynik nie wymaga dodatkowej sanityzacji.

Zmienne ``{{a.b}}`` są zamieniane na osobne segmenty dopiero PO parsowaniu – wartość zmiennej
nie może więc zmienić formatowania ani wstrzyknąć znaczników.
"""

import html
import re
from typing import Any, Callable


VARIABLE_RE = re.compile(r"\{\{\s*([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\s*\}\}")
ANY_PLACEHOLDER_RE = re.compile(r"\{\{(.*?)\}\}")
_SENTINEL_RE = re.compile("\x00(\\d+)\x00")
_HEADING_RE = re.compile(r"^(#{1,3})\s+(.*?)\s*#*\s*$")
_HR_RE = re.compile(r"^\s*(?:-{3,}|\*{3,}|_{3,})\s*$")
_UL_RE = re.compile(r"^\s*[-*]\s+(.*)$")
_OL_RE = re.compile(r"^\s*(\d{1,4})[.)]\s+(.*)$")
_INLINE_TOKEN_RE = re.compile(r"\\[\\*]|\*\*|\*")

Segment = dict[str, Any]
Block = dict[str, Any]


def extract_variables(body: str) -> list[str]:
    """Klucze zmiennych w kolejności pierwszego wystąpienia."""
    seen: dict[str, None] = {}
    for match in VARIABLE_RE.finditer(body or ""):
        seen.setdefault(match.group(1), None)
    return list(seen)


def invalid_placeholders(body: str) -> list[str]:
    return [match.group(0) for match in ANY_PLACEHOLDER_RE.finditer(body or "") if not VARIABLE_RE.fullmatch(match.group(0))]


def _inline(text: str, keys: list[str]) -> list[Segment]:
    tokens = []
    position = 0
    for match in _INLINE_TOKEN_RE.finditer(text):
        if match.start() > position:
            tokens.append(("text", text[position:match.start()]))
        token = match.group(0)
        tokens.append(("text", token[1]) if token.startswith("\\") else ("mark", token))
        position = match.end()
    if position < len(text):
        tokens.append(("text", text[position:]))

    # Niesparowany znacznik (np. pojedyncza gwiazdka) zostaje zwykłym tekstem.
    for marker in ("**", "*"):
        indexes = [i for i, (kind, value) in enumerate(tokens) if kind == "mark" and value == marker]
        if len(indexes) % 2:
            tokens[indexes[-1]] = ("text", marker)

    segments: list[Segment] = []
    bold = italic = False
    for kind, value in tokens:
        if kind == "mark":
            if value == "**":
                bold = not bold
            else:
                italic = not italic
            continue
        position = 0
        for match in _SENTINEL_RE.finditer(value):
            if match.start() > position:
                segments.append({"t": value[position:match.start()], "b": bold, "i": italic})
            segments.append({"var": keys[int(match.group(1))], "b": bold, "i": italic})
            position = match.end()
        if position < len(value):
            segments.append({"t": value[position:], "b": bold, "i": italic})
    return segments


def _join_lines(lines: list[str], keys: list[str]) -> list[Segment]:
    segments: list[Segment] = []
    for index, line in enumerate(lines):
        if index:
            segments.append({"br": True})
        segments.extend(_inline(line.strip(), keys))
    return segments


def parse(body: str) -> list[Block]:
    """Markdown → bloki z segmentami; zmienne zostają jako segmenty ``{"var": klucz}``."""
    keys: list[str] = []

    def to_sentinel(match: re.Match) -> str:
        keys.append(match.group(1))
        return f"\x00{len(keys) - 1}\x00"

    text = VARIABLE_RE.sub(to_sentinel, (body or "").replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n"))
    blocks: list[Block] = []
    paragraph: list[str] = []
    list_block: Block | None = None
    list_lines: list[list[str]] = []

    def flush_paragraph():
        if paragraph:
            blocks.append({"type": "p", "inlines": _join_lines(paragraph, keys)})
            paragraph.clear()

    def flush_list():
        nonlocal list_block
        if list_block is not None:
            list_block["items"] = [_join_lines(lines, keys) for lines in list_lines]
            blocks.append(list_block)
            list_block = None
            list_lines.clear()

    for line in text.split("\n"):
        if not line.strip():
            flush_paragraph()
            flush_list()
            continue
        heading = _HEADING_RE.match(line)
        if heading:
            flush_paragraph()
            flush_list()
            blocks.append({"type": "h", "level": len(heading.group(1)), "inlines": _inline(heading.group(2), keys)})
            continue
        if _HR_RE.match(line):
            flush_paragraph()
            flush_list()
            blocks.append({"type": "hr"})
            continue
        unordered, ordered = _UL_RE.match(line), _OL_RE.match(line)
        if unordered or ordered:
            flush_paragraph()
            list_type = "ul" if unordered else "ol"
            if list_block is None or list_block["type"] != list_type:
                flush_list()
                list_block = {"type": list_type}
                if ordered:
                    list_block["start"] = int(ordered.group(1))
            list_lines.append([(unordered or ordered).group(1 if unordered else 2)])
            continue
        if list_block is not None and line[:1] in (" ", "\t"):
            list_lines[-1].append(line)
            continue
        flush_list()
        paragraph.append(line)
    flush_paragraph()
    flush_list()
    return blocks


def resolve(blocks: list[Block], value_for: Callable[[str], str | None]) -> list[Block]:
    """Podstawia wartości zmiennych. ``None`` = brak wartości (segment dostaje ``missing``)."""

    def segments(items: list[Segment]) -> list[Segment]:
        result = []
        for segment in items:
            if "var" in segment:
                value = value_for(segment["var"])
                segment = {**segment, "t": value or "", "missing": value is None}
            result.append(segment)
        return result

    resolved = []
    for block in blocks:
        block = dict(block)
        if "inlines" in block:
            block["inlines"] = segments(block["inlines"])
        if "items" in block:
            block["items"] = [segments(item) for item in block["items"]]
        resolved.append(block)
    return resolved


def _segments_html(items: list[Segment]) -> str:
    parts = []
    for segment in items:
        if segment.get("br"):
            parts.append("<br>")
            continue
        if segment.get("missing"):
            parts.append(f'<mark class="missing-variable">{{{{{html.escape(segment["var"])}}}}}</mark>')
            continue
        text = html.escape(segment.get("t", ""), quote=True).replace("\n", "<br>")
        if segment.get("i"):
            text = f"<em>{text}</em>"
        if segment.get("b"):
            text = f"<strong>{text}</strong>"
        parts.append(text)
    return "".join(parts)


def to_html(blocks: list[Block]) -> str:
    out = []
    for block in blocks:
        kind = block["type"]
        if kind == "h":
            out.append(f"<h{block['level']}>{_segments_html(block['inlines'])}</h{block['level']}>")
        elif kind == "p":
            out.append(f"<p>{_segments_html(block['inlines'])}</p>")
        elif kind == "hr":
            out.append("<hr>")
        else:
            start = f' start="{int(block["start"])}"' if kind == "ol" and block.get("start", 1) != 1 else ""
            items = "".join(f"<li>{_segments_html(item)}</li>" for item in block["items"])
            out.append(f"<{kind}{start}>{items}</{kind}>")
    return "\n".join(out)
