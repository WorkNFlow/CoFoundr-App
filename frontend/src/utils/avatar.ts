/**
 * Generates a deterministic avatar URL via the DiceBear HTTP API.
 * Uses dark surface-compatible background colors from DESIGN.md.
 */
export function getDiceBearAvatar(
  seed: string,
  style: 'notionists' | 'avataaars' | 'lorelei' = 'notionists'
): string {
  const encodedSeed = encodeURIComponent(seed.trim() || 'cofoundr');
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodedSeed}&backgroundColor=18181b,121215`;
}

/**
 * Generates a new randomized DiceBear avatar URL for avatar regeneration.
 */
export function generateRandomAvatar(baseSeed = 'cofoundr'): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  const seed = `${baseSeed.trim() || 'cofoundr'}-${Date.now()}-${randomPart}`;
  return getDiceBearAvatar(seed);
}
