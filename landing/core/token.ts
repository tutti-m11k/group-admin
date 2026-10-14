// Tokeny z linków w mailach: tylko znaki bezpieczne w URL (base64url / hex), żeby żadna wartość
// z adresu nie mogła zmienić ścieżki wywołania backendu.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{4,256}$/;

export function isValidToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}
