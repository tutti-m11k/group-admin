"""Maile dokumentów. Uruchamiane jako BackgroundTasks – błąd SMTP nie cofa wysyłki ani akceptacji."""

import os

from utils.logger import logger
from utils.mailer import send_email


async def send_document_link(*, recipient_email: str, recipient_name: str, title: str, url: str, expires_at) -> None:
    text = (
        f"Dzień dobry {recipient_name},\n\n"
        f"przesyłamy dokument „{title}” do zapoznania się i akceptacji:\n\n{url}\n\n"
        f"Link jest ważny do {expires_at:%d.%m.%Y}. Akceptacja następuje w formie dokumentowej "
        "przez podanie imienia i nazwiska osoby upoważnionej.\n\nZespół Group Admin"
    )
    try:
        await send_email(subject=f"Dokument do akceptacji: {title}", recipient=recipient_email, text_body=text)
    except Exception:
        logger.exception("Nie udało się wysłać linku do dokumentu na %s", recipient_email)


async def send_acceptance_confirmation(*, recipient_email: str, title: str, accepted_by_name: str, content_hash: str, pdf: bytes, filename: str) -> None:
    text = (
        f"Dokument „{title}” został zaakceptowany przez: {accepted_by_name}.\n"
        f"Suma SHA-256 treści: {content_hash}\n\n"
        "W załączniku przesyłamy PDF ze śladem akceptacji.\n\nZespół Group Admin"
    )
    attachments = [{"content": pdf, "filename": filename}]
    for recipient in dict.fromkeys(filter(None, [recipient_email, os.getenv("PLATFORM_EMAIL")])):
        try:
            await send_email(subject=f"Zaakceptowano: {title}", recipient=recipient, text_body=text, attachments=attachments)
        except Exception:
            logger.exception("Nie udało się wysłać potwierdzenia akceptacji na %s", recipient)
