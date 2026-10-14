from pathlib import Path

from fpdf import FPDF


def generate_contract_pdf(contract) -> bytes:
    pdf = FPDF(orientation="P", unit="mm", format="A4")
    fonts = Path(__file__).resolve().parent / "fonts"
    pdf.add_font("Contract", "", str(fonts / "Arial.ttf"))
    pdf.add_font("Contract", "B", str(fonts / "Arial Bold.ttf"))
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    pdf.set_font("Contract", "B", 18)
    pdf.cell(0, 10, "Group Admin", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Contract", "", 9)
    pdf.set_text_color(90, 90, 90)
    pdf.cell(0, 7, f"Umowa nr {contract.id} · wersja {contract.version}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(6)

    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Contract", "", 11)
    pdf.multi_cell(0, 6, contract.content)
    pdf.ln(8)

    pdf.set_font("Contract", "B", 10)
    pdf.cell(0, 7, "Ślad elektroniczny", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Contract", "", 8)
    pdf.set_text_color(80, 80, 80)
    lines = [
        f"Status: {contract.status}",
        f"Suma SHA-256 treści: {contract.terms_hash}",
        f"Wygenerowano: {contract.generated_at.isoformat()}",
    ]
    if contract.sent_at:
        lines.append(f"Wysłano: {contract.sent_at.isoformat()}")
    if contract.accepted_at:
        lines.append(f"Zaakceptowano: {contract.accepted_at.isoformat()}")
        lines.append(f"Akceptujący: {contract.accepted_by_name or 'brak danych'}")
        lines.append(f"Adres IP: {contract.accepted_by_ip or 'brak danych'}")
    pdf.multi_cell(0, 5, "\n".join(lines))
    return bytes(pdf.output())
