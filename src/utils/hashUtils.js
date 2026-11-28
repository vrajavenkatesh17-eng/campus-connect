/**
 * Campus Connect — Hash Utilities
 * Computes SHA-256 hash using native browser crypto API for file deduplication.
 */

export async function computeFileSHA256(file) {
  if (!file || !(file instanceof Blob)) return null;
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
