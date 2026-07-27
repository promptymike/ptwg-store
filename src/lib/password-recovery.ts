export const PASSWORD_RECOVERY_COOKIE = "templify-password-recovery";
export const PASSWORD_RECOVERY_MAX_AGE_SECONDS = 15 * 60;

export function isValidRecoveryTokenHash(value: string | null | undefined) {
  return Boolean(
    value &&
      value.length >= 20 &&
      value.length <= 1024 &&
      /^[A-Za-z0-9._~-]+$/.test(value),
  );
}
