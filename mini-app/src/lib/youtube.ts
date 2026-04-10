/**
 * Extracts a YouTube video ID from a full YouTube URL.
 * Returns null if the URL is empty, null, or not a valid YouTube URL.
 */
export function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    // youtu.be/<id>
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '');
      return id || null;
    }
    // youtube.com/watch?v=<id>
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      return v || null;
    }
    // youtube.com/embed/<id>
    const embedMatch = u.pathname.match(/\/embed\/([^/?]+)/);
    if (embedMatch) return embedMatch[1];
    return null;
  } catch {
    return null;
  }
}
