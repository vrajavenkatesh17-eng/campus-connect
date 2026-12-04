/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Nickname & clean display name utilities (S-GREET).
 *
 * Rules:
 * - Nickname: nullable, 2-20 chars after trim
 * - Allowed: letters of any script (Tamil + combining marks included), spaces, dot, hyphen, apostrophe
 * - Disallowed: digits, emoji, URLs, HTML
 * - Clean name fallback: first word of clean full name; NEVER use register number
 */

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;

const URL_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|edu|gov|in|io|co|uk|dev|app|xyz|info|biz)\b)/i;
const HTML_PATTERN = /<[^>]*>|[<>]|&[a-zA-Z0-9#]+;/;
const EMOJI_PATTERN = /[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Extended_Pictographic}|\uFE0F|\u200D|\u20E3/u;
const DIGIT_PATTERN = /[\d\p{N}]/u;
const ALLOWED_CHARS_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
const HAS_LETTER_PATTERN = /\p{L}/u;

/**
 * Normalizes apostrophes and collapses whitespace for validation/display.
 */
export function normalizeNicknameInput(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u2018\u2019]/g, "'").trim();
}

/**
 * Validates nickname against S-GREET DB & UI constraints.
 * Returns { valid: boolean, value: string | null, error: string | null }
 */
export function validateNickname(rawValue) {
  const trimmed = normalizeNicknameInput(rawValue);

  if (!trimmed) {
    return { valid: true, value: null, error: null };
  }

  const charCount = [...trimmed].length;
  if (charCount < NICKNAME_MIN_LENGTH) {
    return {
      valid: false,
      value: trimmed,
      error: `Nickname must be at least ${NICKNAME_MIN_LENGTH} characters.`,
    };
  }
  if (charCount > NICKNAME_MAX_LENGTH) {
    return {
      valid: false,
      value: trimmed,
      error: `Nickname must be ${NICKNAME_MAX_LENGTH} characters or fewer.`,
    };
  }

  if (HTML_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'HTML tags and special markup are not allowed.',
    };
  }

  if (URL_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'URLs and web links are not allowed.',
    };
  }

  if (DIGIT_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Numbers and digits are not allowed.',
    };
  }

  if (EMOJI_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Emoji are not allowed.',
    };
  }

  if (!ALLOWED_CHARS_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: "Use only letters, spaces, dots (.), hyphens (-), or apostrophes (').",
    };
  }

  if (!HAS_LETTER_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Nickname must include at least one letter.',
    };
  }

  return { valid: true, value: trimmed, error: null };
}

/**
 * Strips institutional register numbers and ID tokens from a raw name string.
 */
export function cleanFullName(rawName, registerNumber = '') {
  if (!rawName || typeof rawName !== 'string') return '';

  let cleaned = rawName;

  if (registerNumber && typeof registerNumber === 'string' && registerNumber.trim()) {
    const escaped = registerNumber.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '');
  }

  // Strip typical FXEC register numbers & any token containing digits (e.g. 950722104001, 25CSR101, 21IT045)
  cleaned = cleaned
    .replace(/\b[A-Z0-9]*\d+[A-Z0-9]*\b/gi, '')
    .replace(/[()[\]{}]+/g, ' ')
    .replace(/^[\s\-_.,]+|[\s\-_.,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned;
}

/**
 * Extracts the first word of the clean full name (never returning a register number).
 */
export function getFirstWordOfCleanName(rawName, registerNumber = '') {
  const cleaned = cleanFullName(rawName, registerNumber);
  if (!cleaned) return '';

  const firstWord = cleaned.split(/\s+/)[0] || '';
  if (!firstWord || DIGIT_PATTERN.test(firstWord)) return '';
  return firstWord;
}

/**
 * Resolves the display name for <Greeting /> and Navbar:
 * 1. Valid profile.nickname (2-20 chars)
 * 2. First word of clean full name (from profile.name or user metadata)
 * 3. Email local part ONLY if it contains no digits and is not a register number
 * 4. Friendly role fallback (never a register number)
 */
export function getGreetingDisplayName(profile, user, role = 'student') {
  const nickCheck = validateNickname(profile?.nickname || '');
  if (nickCheck.valid && nickCheck.value) {
    return nickCheck.value;
  }

  const rawName = profile?.name || user?.user_metadata?.full_name || user?.user_metadata?.name || '';
  const firstWord = getFirstWordOfCleanName(rawName, profile?.register_number);
  if (firstWord) {
    return firstWord;
  }

  const emailLocal = user?.email ? user.email.split('@')[0] : '';
  const cleanEmailWord = getFirstWordOfCleanName(
    emailLocal.replace(/[._-]+/g, ' '),
    profile?.register_number
  );
  if (cleanEmailWord && cleanEmailWord.length >= 2) {
    return cleanEmailWord;
  }

  if (role === 'admin') return 'Admin';
  if (role === 'coordinator') return 'Coordinator';
  return 'Student';
}
