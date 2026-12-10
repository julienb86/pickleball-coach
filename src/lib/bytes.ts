/**
 * Base64 (with or without a "data:...;base64," prefix) to raw bytes, for
 * Supabase Storage uploads. Reading a picture back as base64 is the reliable
 * way on a phone: fetching the local file can give an empty body.
 */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64.replace(/^data:[^,]*,/, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
