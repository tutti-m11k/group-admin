"""PDF wydanego dokumentu z sekcją „Ślad akceptacji” (wzór: utils/contract_pdf.py)."""

from datetime import datetime, timezone
from pathlib import Path

from fpdf import FPDF


FONTS = Path(__file__).resolve().parents[2] / "utils" / "fonts"
HEADING_SIZES = {1: 16, 2: 13, 3: 11.5}
BODY_SIZE = 10.5
LINE_HEIGHT = 5.5


def _iso(value: datetime | None) -> str:
    if value is None:
        return "—"
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def _write_segments(pdf: FPDF, segments: list[dict], size: float, base_style: str = "") -> None:
    for segment in segments:
        if segment.get("br"):
            pdf.ln(LINE_HEIGHT)
            continue
        text = segment.get("t", "")
        if segment.get("missing"):
            text = "{{" + segment["var"] + "}}"
        # Brak kroju „bold italic” – pogrubienie ma pierwszeństwo.
        style = "B" if segment.get("b") or "B" in base_style else ("I" if segment.get("i") else "")
        pdf.set_font("Doc", style, size)
        pdf.write(LINE_HEIGHT, text)


def render_pdf(document, blocks: list[dict]) -> bytes:
    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.add_font("Doc", "", str(FONTS / "Arial.ttf"))
    pdf.add_font("Doc", "B", str(FONTS / "Arial Bold.ttf"))
    pdf.add_font("Doc", "I", str(FONTS / "Arial Italic.ttf"))
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.set_title(document.title)
    pdf.add_page()

    pdf.set_font("Doc", "", 8.5)
    pdf.set_text_color(90, 90, 90)
    version = f" · szablon v{document.template_version}" if document.template_version else ""
    pdf.multi_cell(0, 5, f"{document.issuer_name} · dokument nr {document.id}{version}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)
    pdf.set_text_color(20, 20, 20)

    for block in blocks:
        kind = block["type"]
        if kind == "h":
            pdf.ln(2)
            _write_segments(pdf, block["inlines"], HEADING_SIZES.get(block["level"], BODY_SIZE), "B")
            pdf.ln(LINE_HEIGHT + 2)
        elif kind == "p":
            _write_segments(pdf, block["inlines"], BODY_SIZE)
            pdf.ln(LINE_HEIGHT + 2.5)
        elif kind == "hr":
            y = pdf.get_y() + 1
            pdf.line(pdf.l_margin, y, pdf.w - pdf.r_margin, y)
            pdf.ln(4)
        else:
            for index, item in enumerate(block["items"]):
                marker = f"{block.get('start', 1) + index}." if kind == "ol" else "•"
                pdf.set_font("Doc", "", BODY_SIZE)
                pdf.set_x(pdf.l_margin + 3)
                pdf.write(LINE_HEIGHT, f"{marker} ")
                left = pdf.l_margin
                pdf.set_left_margin(left + 9)
                _write_segments(pdf, item, BODY_SIZE)
                pdf.set_left_margin(left)
                pdf.ln(LINE_HEIGHT + 1)
            pdf.ln(1.5)

    pdf.ln(6)
    pdf.set_font("Doc", "B", 10)
    pdf.cell(0, 7, "Ślad akceptacji", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Doc", "", 8)
    pdf.set_text_color(70, 70, 70)
    lines = [
        f"Status: {document.status}",
        f"Suma SHA-256 treści (body_html): {document.content_hash}",
        f"Wystawca: {document.issuer_name}",
        f"Odbiorca: {document.recipient_name} <{document.recipient_email}>",
        f"Utworzono: {_iso(document.created_at)}",
        f"Wysłano: {_iso(document.sent_at)}",
        f"Otwarto: {_iso(document.viewed_at)}",
    ]
    if document.accepted_at:
        position = f", {document.accepted_by_position}" if document.accepted_by_position else ""
        lines += [
            "Forma: dokumentowa (akceptacja treści przez osobę upoważnioną)",
            f"Zaakceptowano: {_iso(document.accepted_at)}",
            f"Akceptujący: {document.accepted_by_name}{position}",
            f"Adres IP: {document.accepted_by_ip or 'brak danych'}",
            f"Przeglądarka: {document.accepted_by_user_agent or 'brak danych'}",
            f"Suma SHA-256 akceptacji: {document.acceptance_hash}",
        ]
    else:
        lines.append("Dokument nie został zaakceptowany – wydruk informacyjny.")
    pdf.multi_cell(0, 4.5, "\n".join(lines))
    return bytes(pdf.output())
