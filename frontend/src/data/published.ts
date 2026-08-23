import type { Platform, PublishedMetrics } from "../types";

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
 * Engagement is intentionally demo data in this frontend prototype. It is
 * derived from the URL so it stays stable and lets the complete reporting flow
 * be tested without pretending a platform account is connected.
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
  /** False when the optional YouTube title/thumbnail lookup did not complete. */
  enriched: boolean;
  metrics: PublishedMetrics | null;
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

function demoMetrics(url: string): PublishedMetrics {
  const seed = [...url].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 17);
  const views = 420 + seed % 12800;
  return {
    views,
    likes: Math.max(18, Math.round(views * (0.035 + (seed % 35) / 1000))),
    comments: Math.max(3, Math.round(views * (0.004 + (seed % 9) / 1000))),
    collectedAt: new Date().toISOString(),
    source: "Prototype demo",
  };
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
    metrics: demoMetrics(url),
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
      metrics: base.metrics,
    };
  } catch {
    return base;
  }
}
