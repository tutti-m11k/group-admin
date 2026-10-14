from fpdf import FPDF
from datetime import date
import os
from itertools import groupby

class CalendarPDF(FPDF):
    def header(self):
        # Draw a primary color band at the top
        self.set_fill_color(0, 188, 212) # primary-color equivalent
        self.rect(0, 0, 210, 35, 'F')
        
        # White UI for header on dark band
        self.set_text_color(255, 255, 255)
        
        # Logo Box
        self.set_fill_color(255, 255, 255)
        self.rect(15, 10, 15, 15, 'F')
        self.set_text_color(0, 188, 212)
        self.set_font("ArialUnicode", "B", 12)
        self.set_xy(15, 10)
        self.cell(15, 15, "CM", align='C')
        
        # Title
        self.set_text_color(255, 255, 255)
        self.set_font("ArialUnicode", "B", 18)
        self.set_xy(35, 10)
        self.cell(0, 10, "Harmonogram Pracy Edukacyjnej", ln=True)
        
        self.set_font("ArialUnicode", "", 10)
        self.set_xy(35, 18)
        self.cell(0, 5, f"GroupAdmin - Oficjalny Dokument | Wygenerowano: {date.today().strftime('%d.%m.%Y')}", ln=True)
        
        self.set_text_color(0, 0, 0) # Reset
        self.set_y(40)

    def footer(self):
        self.set_y(-15)
        self.set_font("ArialUnicode", "I", 8)
        self.set_text_color(150, 150, 150)
        self.cell(0, 10, f"Strona {self.page_no()}/{{nb}} - GroupAdmin © {date.today().year}", align='C')

def generate_calendar_pdf(events, date_from, date_to, city, facility_map, facility_address_map=None):
    pdf = CalendarPDF(orientation='P', unit='mm', format='A4')
    
    # Fonts
    base_path = os.path.dirname(os.path.abspath(__file__))
    fonts_dir = os.path.join(base_path, "fonts")
    
    regular_font = os.path.join(fonts_dir, "Arial.ttf")
    bold_font = os.path.join(fonts_dir, "Arial Bold.ttf")
    italic_font = os.path.join(fonts_dir, "Arial Italic.ttf")
    
    if os.path.exists(regular_font):
        pdf.add_font("ArialUnicode", "", regular_font)
        pdf.add_font("ArialUnicode", "B", bold_font)
        pdf.add_font("ArialUnicode", "I", italic_font)
    else:
        # Fallback to standard
        pdf.add_font("ArialUnicode", "", style="", family="helvetica")
        pdf.add_font("ArialUnicode", "B", style="B", family="helvetica")
        pdf.add_font("ArialUnicode", "I", style="I", family="helvetica")
    
    pdf.set_font("ArialUnicode", size=10)
    pdf.alias_nb_pages()
    pdf.add_page()

    # Meta Section (More prominent)
    pdf.set_font("ArialUnicode", "B", 11)
    city_display = city if city and city != "Wszystkie" else "WSZYSTKIE MIASTA"
    
    # Styled box for parameters
    pdf.set_fill_color(252, 252, 252)
    pdf.set_text_color(100, 100, 100)
    meta_text = f"LOKALIZACJA: {city_display.upper()}   |    OKRES: {date_from.strftime('%d.%m.%Y')} - {date_to.strftime('%d.%m.%Y')}"
    pdf.cell(0, 12, meta_text, border="B", ln=True, align='L')
    pdf.ln(8)
    pdf.set_text_color(0, 0, 0)

    if not events:
        pdf.set_font("ArialUnicode", "I", 12)
        pdf.cell(0, 20, "Brak zaplanowanych wydarzeń edukacyjnych w tym okresie.", align='C', ln=True)
        return pdf.output()

    # Sort events by date and time
    sorted_events = sorted(events, key=lambda x: (x.event_date, x.start_time))
    
    # Polish strings
    POLISH_DAYS = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"]
    POLISH_MONTHS = ["Stycznia", "Lutego", "Marca", "Kwietnia", "Maja", "Czerwca", "Lipca", "Sierpnia", "Września", "Października", "Listopada", "Grudnia"]

    # Group by date
    for day, day_events in groupby(sorted_events, key=lambda x: x.event_date):
        day_ev_list = list(day_events)
        
        # Day Header
        pdf.set_font("ArialUnicode", "B", 12)
        pdf.set_text_color(0, 188, 212)
        day_name = POLISH_DAYS[day.weekday()]
        month_name = POLISH_MONTHS[day.month - 1]
        pdf.cell(0, 10, f"{day_name.upper()}, {day.day} {month_name.upper()} {day.year}", ln=True)
        pdf.set_text_color(0, 0, 0)
        
        # Create Table for this day
        with pdf.table(
            borders_layout="HORIZONTAL_LINES",
            cell_fill_color=(255, 255, 255),
            cell_fill_mode="ROWS",
            col_widths=(15, 55, 65, 55), # Optimized for Portrait with address
            line_height=10,
            text_align="LEFT",
            width=190
        ) as table:
            # Header Row
            pdf.set_font("ArialUnicode", "B", 9)
            pdf.set_text_color(150, 150, 150)
            header = table.row()
            header.cell("GODZ")
            header.cell("PLACÓWKA")
            header.cell("TYTUŁ WYDARZENIA / PROGRAM")
            header.cell("ADRES")
            pdf.set_text_color(0, 0, 0)

            # Content Rows
            pdf.set_font("ArialUnicode", "", 10)
            for ev in day_ev_list:
                row = table.row()
                row.cell(ev.start_time.strftime("%H:%M"))

                # Clean up facility name: remove city suffix if redundant
                fac_name = facility_map.get(ev.facility_code, ev.facility_code)
                if city and city != "Wszystkie" and f" - {city}" in fac_name:
                    fac_name = fac_name.replace(f" - {city}", "")

                fac_address = (facility_address_map or {}).get(ev.facility_code, "")

                row.cell(fac_name)
                row.cell(ev.title)
                row.cell(fac_address)
        
        pdf.ln(6) # Space between days

    return pdf.output()
