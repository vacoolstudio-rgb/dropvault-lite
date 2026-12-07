// Masks configured secrets wherever they could leak into a log line (messages, stacks).
export type SecretMasker = (text: string) => string;

const MASK = '[redacted]';

export function createSecretMasker(secrets: readonly string[]): SecretMasker {
  const needles = secrets.filter((secret) => secret.length >= 8);
  return (text) => {
    let masked = text;
    for (const needle of needles) masked = masked.split(needle).join(MASK);
    return masked;
  };
}

// The password part of a postgresql:// URL, if any.
export function databasePasswordOf(url: string): string | undefined {
  try {
    const password = new URL(url).password;
    return password === '' ? undefined : decodeURIComponent(password);
  } catch {
    return undefined;
  }
}
