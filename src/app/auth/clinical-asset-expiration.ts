const REFRESH_BEFORE = 6 * 60 * 60 * 1000;
const collections = new Set(['attachedImagesUrls', 'uploadedFiles', 'attachments']);
function storageUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      (url.hostname === 'storage.googleapis.com' ||
        url.hostname === 'firebasestorage.googleapis.com' ||
        url.hostname.endsWith('.storage.googleapis.com'))
      ? url
      : null;
  } catch {
    return null;
  }
}
function expiresAt(url: URL): number {
  const date = url.searchParams.get('X-Goog-Date'),
    seconds = Number(url.searchParams.get('X-Goog-Expires'));
  if (
    !/^\d{8}T\d{6}Z$/.test(date || '') ||
    !Number.isFinite(seconds) ||
    seconds < 1 ||
    seconds > 604800
  )
    return 0;
  return (
    Date.parse(
      `${date!.slice(0, 4)}-${date!.slice(4, 6)}-${date!.slice(6, 8)}T${date!.slice(9, 11)}:${date!.slice(11, 13)}:${date!.slice(13, 15)}Z`,
    ) +
    seconds * 1000
  );
}
export function clinicalAssetNeedsRefresh(value: any, now = Date.now()): boolean {
  if (Array.isArray(value)) return value.some((item) => clinicalAssetNeedsRefresh(item, now));
  if (!value || typeof value !== 'object') return false;
  for (const [key, child] of Object.entries(value)) {
    if (!collections.has(key) || !Array.isArray(child)) {
      if (clinicalAssetNeedsRefresh(child, now)) return true;
      continue;
    }
    for (const attachment of child) {
      if (!attachment || typeof attachment !== 'object') continue;
      if (attachment.assetAccessError) return true;
      if (
        attachment.assetReadExpiresAt &&
        !(Date.parse(attachment.assetReadExpiresAt) > now + REFRESH_BEFORE)
      )
        return true;
      const urls = [attachment.url, attachment.smallUrl, attachment.mediumUrl]
        .map(storageUrl)
        .filter((url): url is URL => !!url);
      if (urls.some((url) => !(expiresAt(url) > now + REFRESH_BEFORE))) return true;
      if (attachment.storagePath && !attachment.url) return true;
    }
  }
  return false;
}
