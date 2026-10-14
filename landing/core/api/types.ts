// Kontrakt D (roadmapa 2026-10): publiczny widok wysłanego dokumentu.
export type PublicDocumentStatus = "draft" | "sent" | "viewed" | "accepted" | "rejected" | "expired";

export type PublicDocumentOut = {
  title: string;
  body_html: string;
  content_hash: string;
  status: PublicDocumentStatus;
  issuer: { name: string };
  recipient: { name: string; email: string };
  issued_at: string | null;
  expires_at: string | null;
  accepted_at: string | null;
  accepted_by_name: string | null;
  pdf_available: boolean;
};

// Kontrakt F: publiczny podgląd zaproszenia do organizacji.
export type InvitationStatus = "pending" | "accepted" | "declined" | "revoked" | "expired";

export type PublicInvitationOut = {
  organization: { name: string; city: string | null };
  role: string;
  status: InvitationStatus;
  message: string | null;
  expires_at: string | null;
};
