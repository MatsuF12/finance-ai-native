export interface PasswordChecks {
  minLength: boolean;
  letter: boolean;
  number: boolean;
}

export function checkPassword(password: string): PasswordChecks {
  return {
    minLength: password.length >= PASSWORD_MIN_LENGTH,
    letter: /\p{L}/u.test(password),
    number: /\d/.test(password),
  };
}

export function isPasswordValid(password: string): boolean {
  const checks = checkPassword(password);
  return checks.minLength && checks.letter && checks.number;
}

export const PASSWORD_MIN_LENGTH = 8;
