import type { Platform } from "../types";

/**
 * Reading a published post back from its link.
 *
 * The app cannot see anyone's account, so publishing has always been taken on
 * the creator's word. Asking for the link costs one paste and turns a claim
 * into a record: the Vault can link to the finished piece, and the cycle review
 * can show what actually went out rather than a count.
 *
 * **YouTube** exposes a public oEmbed endpoint that reflects the request origin
 * in `Access-Control-Allow-Origin`, so the browser can read the real title,
 * channel and thumbnail with no key and no server. Verified against the live
 * endpoint rather than assumed — most oEmbed providers do *not* send that
 * header, and Instagram's has required an app token since 2020.
 *
 * **Instagram** therefore gets the link stored and nothing fetched. Guessing at
 * a thumbnail would mean scraping, which needs a paid proxy, a server to hold
 * the token, and a fight with the platform's terms. Not worth it to avoid one
 * paste.
 *
 * Every fetch here is optional and best-effort: offline, blocked or rate
 * limited, the link is still saved and the app carries on.
 */

export interface PublishedMeta {
  url: string;
  platform: Platform | "Other";
  title: string | null;
  author: string | null;
  thumbnail: string | null;
  /** False when we only have the link — offline, or a platform we cannot read. */
  enriched: boolean;
}

const YOUTUBE_ID =
  /(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export function detectPlatform(url: string): PublishedMeta["platform"] {
  if (/youtube\.com|youtu\.be/i.test(url)) return "YouTube";
  if (/instagram\.com/i.test(url)) return "Instagram";
  return "Other";
}

export function youtubeId(url: string): string | null {
  return url.match(YOUTUBE_ID)?.[1] ?? null;
}

export function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    return Boolean(parsed.hostname.includes("."));
  } catch {
    return false;
  }
}

export function normaliseUrl(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
}

/**
 * Best-effort metadata for a published link.
 *
 * Never throws and never blocks the publish itself — the worst case is a link
 * with no title, which is still better than no link.
 */
export async function readPublished(rawUrl: string): Promise<PublishedMeta> {
  const url = normaliseUrl(rawUrl);
  const platform = detectPlatform(url);
  const id = youtubeId(url);

  const base: PublishedMeta = {
    url,
    platform,
    title: null,
    author: null,
    // The thumbnail is a plain image URL, so it renders even when the oEmbed
    // request fails — images are not subject to the CORS rules fetch obeys.
    thumbnail: id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null,
    enriched: false,
  };

  if (platform !== "YouTube") return base;

  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return base;
    const data = (await response.json()) as {
      title?: string; author_name?: string; thumbnail_url?: string;
    };
    return {
      ...base,
      title: data.title ?? null,
      author: data.author_name ?? null,
      thumbnail: data.thumbnail_url ?? base.thumbnail,
      enriched: Boolean(data.title),
    };
  } catch {
    return base;
  }
}
