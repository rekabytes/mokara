export const PASSWORD_MIN_CHARACTERS = 8;
export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_GUIDANCE = `At least ${PASSWORD_MIN_CHARACTERS} characters, up to ${PASSWORD_MAX_BYTES} bytes. Symbols and emoji may use more than one byte.`;

const encoder = new TextEncoder();

/** New passwords only. Never trim, normalize or truncate a password. */
export function newPasswordError(password: string): string | null {
  if (Array.from(password).length < PASSWORD_MIN_CHARACTERS) {
    return `Use at least ${PASSWORD_MIN_CHARACTERS} characters for your password.`;
  }
  if (encoder.encode(password).byteLength > PASSWORD_MAX_BYTES) {
    return `Password is too long. Use up to ${PASSWORD_MAX_BYTES} bytes; symbols and emoji may use more than one byte.`;
  }
  return null;
}
