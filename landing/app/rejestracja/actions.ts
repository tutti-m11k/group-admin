"use server";

import { apiBaseUrl, clientHeaders } from "@/core/api/backend";
import { TERMS_VERSION } from "@/core/site";

export type SignupField =
  | "organization_name"
  | "contact_name"
  | "email"
  | "phone"
  | "city"
  | "password"
  | "password_confirm"
  | "accepted_terms";

export type SignupState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors: Partial<Record<SignupField, string>>;
      values: Partial<Record<SignupField, string>>;
    }
  | {
      status: "success";
      organizationName: string;
      loginEmail: string;
      panelUrl: string;
      trialEndsAt: string;
    };

const FIELD_MESSAGES: Partial<Record<SignupField, string>> = {
  organization_name: "Podaj nazwę organizacji (co najmniej 2 znaki).",
  contact_name: "Podaj imię i nazwisko (co najmniej 2 znaki).",
  email: "Podaj prawidłowy adres e-mail.",
  phone: "Podaj prawidłowy numer telefonu albo zostaw pole puste.",
  city: "Nazwa miasta jest za długa.",
  password: "Hasło musi mieć co najmniej 10 znaków oraz zawierać litery i cyfry.",
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function signupOrganization(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const values = {
    organization_name: text(formData, "organization_name"),
    contact_name: text(formData, "contact_name"),
    email: text(formData, "email"),
    phone: text(formData, "phone"),
    city: text(formData, "city"),
  };
  const password = typeof formData.get("password") === "string" ? (formData.get("password") as string) : "";
  const passwordConfirm =
    typeof formData.get("password_confirm") === "string" ? (formData.get("password_confirm") as string) : "";
  const fieldErrors: Partial<Record<SignupField, string>> = {};

  if (values.organization_name.length < 2) fieldErrors.organization_name = FIELD_MESSAGES.organization_name;
  if (values.contact_name.length < 2) fieldErrors.contact_name = FIELD_MESSAGES.contact_name;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fieldErrors.email = FIELD_MESSAGES.email;
  if (password.length < 10 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
    fieldErrors.password = FIELD_MESSAGES.password;
  } else if (new TextEncoder().encode(password).length > 72) {
    fieldErrors.password = "Hasło jest za długie (maksymalnie 72 znaki bez polskich liter).";
  } else if (password !== passwordConfirm) {
    fieldErrors.password_confirm = "Hasła nie są takie same.";
  }
  if (formData.get("accepted_terms") !== "on") {
    fieldErrors.accepted_terms = "Zaakceptuj regulamin i politykę prywatności, aby założyć konto.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Popraw zaznaczone pola.", fieldErrors, values };
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/public/organization-signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(await clientHeaders()),
      },
      body: JSON.stringify({
        ...values,
        phone: values.phone || null,
        city: values.city || null,
        password,
        accepted_terms_version: TERMS_VERSION,
        website: text(formData, "website") || null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("Organization signup request failed", error);
    return {
      status: "error",
      message: "Nie udało się połączyć z serwerem. Spróbuj ponownie za chwilę.",
      fieldErrors: {},
      values,
    };
  }

  if (response.status === 201) {
    const data = await response.json();
    return {
      status: "success",
      organizationName: data.organization_name,
      loginEmail: data.login_email,
      panelUrl: data.panel_url,
      trialEndsAt: data.trial_ends_at,
    };
  }

  if (response.status === 409) {
    return {
      status: "error",
      message: "Konto z tym adresem e-mail już istnieje.",
      fieldErrors: { email: "Ten adres e-mail jest już używany. Zaloguj się do panelu albo zresetuj hasło." },
      values,
    };
  }

  if (response.status === 422) {
    const data = await response.json().catch(() => null);
    const errors: Partial<Record<SignupField, string>> = {};
    for (const item of Array.isArray(data?.detail) ? data.detail : []) {
      const field = item?.loc?.[item.loc.length - 1] as SignupField | undefined;
      if (field && FIELD_MESSAGES[field]) errors[field] = FIELD_MESSAGES[field];
    }
    return { status: "error", message: "Popraw zaznaczone pola.", fieldErrors: errors, values };
  }

  if (response.status === 429) {
    return {
      status: "error",
      message: "Zbyt wiele prób rejestracji z tego adresu. Spróbuj ponownie później.",
      fieldErrors: {},
      values,
    };
  }

  console.error("Organization signup failed with status", response.status);
  return {
    status: "error",
    message: "Coś poszło nie tak po naszej stronie. Spróbuj ponownie za chwilę.",
    fieldErrors: {},
    values,
  };
}
