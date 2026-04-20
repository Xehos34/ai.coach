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

/**
 * Builds a YouTube search URL for an exercise name. Used as a fallback when
 * no curated video_url is set on the exercise row.
 */
export function youtubeSearchUrl(exerciseName: string): string {
  const q = encodeURIComponent(`${exerciseName} proper form technique`);
  return `https://www.youtube.com/results?search_query=${q}`;
}

/**
 * Opens a URL — uses Telegram Mini App's openLink if available (keeps the user
 * inside the app chrome), else falls back to a normal window.open.
 */
export function openExternalLink(url: string) {
  const tg = (window as unknown as { Telegram?: { WebApp?: { openLink?: (u: string) => void } } }).Telegram;
  if (tg?.WebApp?.openLink) {
    tg.WebApp.openLink(url);
    return;
  }
  window.open(url, '_blank', 'noopener');
}
