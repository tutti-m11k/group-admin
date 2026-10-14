# mailet.py
from email.message import EmailMessage
import aiosmtplib
from jinja2 import Environment, FileSystemLoader
from pathlib import Path
from config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SENDER_EMAIL

# Konfiguracja Jinja
TEMPLATES_DIR = Path(__file__).resolve().parent / "email_templates"
jinja_env = Environment(loader=FileSystemLoader(TEMPLATES_DIR))


async def send_email(subject: str, recipient: str, text_body: str, html_template: str = None, context: dict = None, attachments: list = None):
    msg = EmailMessage()
    msg["From"] = SENDER_EMAIL
    msg["To"] = recipient
    msg["Subject"] = subject

    msg.set_content(text_body)

    if html_template:
        try:
            template = jinja_env.get_template(html_template)
            html_body = template.render(**(context or {}))
            msg.add_alternative(html_body, subtype="html")
        except Exception as e:
            print("Błąd szablonu HTML:", e)

    # Add attachments if any
    if attachments:
        for attachment in attachments:
            try:
                content = attachment.get("content")
                filename = attachment.get("filename")
                if content and filename:
                    import mimetypes
                    ctype, encoding = mimetypes.guess_type(filename)
                    if ctype is None or encoding is not None:
                        ctype = "application/octet-stream"
                    maintype, subtype = ctype.split("/", 1)
                    
                    msg.add_attachment(
                        content,
                        maintype=maintype,
                        subtype=subtype,
                        filename=filename
                    )
            except Exception as e:
                print(f"Błąd dodawania załącznika {attachment.get('filename')}: {e}")

    print(f"Próba wysłania e-maila do {recipient} przez {SMTP_HOST}:{SMTP_PORT} (Użytkownik: {SMTP_USER})")
    
    # Port 465 zazwyczaj wymaga implicit TLS (use_tls=True)
    # Port 587 zazwyczaj wymaga STARTTLS (start_tls=True)
    use_ssl = (SMTP_PORT == 465)
    
    smtp = aiosmtplib.SMTP(
        hostname=SMTP_HOST, 
        port=SMTP_PORT, 
        use_tls=use_ssl, 
        start_tls=not use_ssl
    )
    
    try:
        await smtp.connect()
        await smtp.login(SMTP_USER, SMTP_PASSWORD)
        await smtp.send_message(msg)
        await smtp.quit()
        print("E-mail wysłany pomyślnie.")
    except Exception as e:
        print(f"Błąd wysyłania e-maila ({type(e).__name__}):", e)
        raise


async def send_reset_email_code(recipient_email: str, reset_code: str):
    await send_email(
        subject="Kod resetujący hasło",
        recipient=recipient_email,
        text_body=f"""
Cześć!

Twój kod resetujący hasło to:

    {reset_code}

Kod wygaśnie po 30 minutach. Skopiuj go i wklej w formularzu resetu w aplikacji.

Pozdrawiamy,
Zespół Group Admin
""",
        html_template="reset_code.html",
        context={"reset_code": reset_code}
    )


async def send_registration_email_code(recipient_email: str, register_code: str):
    await send_email(
        subject="Kod weryfikacyjny rejestracji",
        recipient=recipient_email,
        text_body=f"""Cześć!

Twój kod weryfikacyjny do rejestracji to:

    {register_code}

Kod wygaśnie po 30 minutach. Wklej go w formularzu rejestracji w aplikacji.

Pozdrawiamy,
Zespół Group Admin
""",
        html_template="register_code.html",
        context={"register_code": register_code}
    )

async def send_user_temp_password_email(recipient_email: str, new_password: str):
    await send_email(
        subject="Tymczasowe hasło do aplikacji Group Admin",
        recipient=recipient_email,
        text_body=f"""
Cześć!

Utowrzyliśmy dla Ciebie nowe hasło w aplikacji Group Admin. Twoje nowe tymczasowe hasło to:

    {new_password}

Zalecamy, abyś po zalogowaniu zmienił je na własne w ustawieniach konta.

Pozdrawiamy,
Zespół Group Admin
""",
        html_template="temporary_password.html",
        context={"temp_password": new_password}
    )


async def send_user_account_created_email(recipient_email: str, new_password: str):
    await send_email(
        subject="Konto w aplikacji Group Admin",
        recipient=recipient_email,
        text_body=f"""Cześć!

Założono dla Ciebie konto w aplikacji Group Admin.
Twoje tymczasowe hasło to:

    {new_password}

Zaloguj się aby wejść do świata Muzykolandii.

Pozdrawiamy,
Zespół Group Admin
""",
        html_template="account_created.html",
        context={"temp_password": new_password}
    )


async def send_general_notification_email(recipient_email: str, subject: str, message: str, attachments: list = None):
    await send_email(
        subject=subject,
        recipient=recipient_email,
        text_body=message,
        html_template="general_notification.html",
        context={
            "subject": subject,
            "message": message
        },
        attachments=attachments
    )
