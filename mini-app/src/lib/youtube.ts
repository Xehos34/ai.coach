/**
 * Extracts a YouTube video ID from a full YouTube URL.
 * Handles youtube.com/watch?v=, youtube.com/embed/, youtube.com/v/, and youtu.be/ forms.
 * Returns null if the URL is falsy or doesn't match.
 */
export function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const re = /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([^&?#]+)/;
  const m = url.match(re);
  return m ? m[1] : null;
}
