const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Sem I e O
const LOWERCASE_CHARS = 'abcdefghijkmnopqrstuvwxyz'; // Sem l
const DIGIT_CHARS = '23456789'; // Sem 0 e 1
const SYMBOL_CHARS = '!@#$%&*';

const ALL_ALLOWED_CHARS =
  UPPERCASE_CHARS + LOWERCASE_CHARS + DIGIT_CHARS + SYMBOL_CHARS;

const MIN_REQUIRED_LENGTH = 4;
const UINT32_RANGE = 0x1_0000_0000;

function getSecureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) {
    return 0;
  }

  const buffer = new Uint32Array(1);
  const unbiasedLimit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;

  let value: number;
  do {
    window.crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= unbiasedLimit);

  return value % maxExclusive;
}

function pickRandomChar(charset: string): string {
  return charset[getSecureRandomInt(charset.length)];
}

/**
 * Gera uma senha aleatória criptograficamente segura (Web Crypto API),
 * contendo obrigatoriamente maiúscula, minúscula, dígito e símbolo,
 * sem caracteres visualmente ambíguos (0, O, I, l, 1).
 */
export function generateRandomPassword(length = 12): string {
  const targetLength = Math.max(MIN_REQUIRED_LENGTH, Math.floor(length));

  const chars: string[] = [
    pickRandomChar(UPPERCASE_CHARS),
    pickRandomChar(LOWERCASE_CHARS),
    pickRandomChar(DIGIT_CHARS),
    pickRandomChar(SYMBOL_CHARS),
  ];

  while (chars.length < targetLength) {
    chars.push(pickRandomChar(ALL_ALLOWED_CHARS));
  }

  // Embaralhamento Fisher-Yates com aleatoriedade criptográfica
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = getSecureRandomInt(i + 1);
    const temp = chars[i];
    chars[i] = chars[j];
    chars[j] = temp;
  }

  return chars.join('');
}
