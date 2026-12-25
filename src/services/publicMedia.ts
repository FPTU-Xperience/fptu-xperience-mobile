/** Public images are loaded directly, without attaching the API session. */
export function publicImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const uri = value.trim();
  if (!/^https:\/\//i.test(uri)) return null;

  try {
    const url = new URL(uri);
    return url.hostname && !url.username && !url.password ? uri : null;
  } catch {
    return null;
  }
}

export function clubImages(club?: { logoUrl?: string | null; coverImageUrl?: string | null }) {
  return {
    logoUrl: publicImageUrl(club?.logoUrl),
    coverImageUrl: publicImageUrl(club?.coverImageUrl),
  };
}