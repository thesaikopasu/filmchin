import { NextRequest, NextResponse } from "next/server";

/**
 * Same-domain TMDB image proxy.
 *
 * Why: browsers in Iran must only talk to filmchin.buildlog.cv (TMDB's image
 * CDN may be filtered/slow), and Vercel Hobby image optimization has a small
 * quota that posters exhausted. This route fetches the image server-side from
 * TMDB and returns it from our own domain with immutable cache headers, so
 * the Vercel CDN serves repeats without invoking the function again.
 *
 * Not an open proxy: the upstream host is fixed to image.tmdb.org, the size
 * must be one of the TMDB variants we actually use, and the file must look
 * like a TMDB image filename. "original" is intentionally not allowed so
 * responses stay light on weak networks.
 */

// Edge runtime: no Node cold start, runs close to the user, and streams the
// upstream body straight through. Cache headers below let the CDN absorb
// repeats so most requests never invoke this at all.
export const runtime = "edge";

const ALLOWED_SIZES = new Set([
  "w92",
  "w154",
  "w185",
  "w300",
  "w342",
  "w500",
  "w780",
  "w1280",
]);

const FILE_PATTERN = /^[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp|svg)$/;

const CACHE_CONTROL =
  "public, max-age=31536000, s-maxage=31536000, immutable, stale-while-revalidate=86400";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ size: string; file: string }> },
) {
  const { size, file } = await params;

  if (!ALLOWED_SIZES.has(size) || !FILE_PATTERN.test(file)) {
    return NextResponse.json({ error: "invalid image" }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`https://image.tmdb.org/t/p/${size}/${file}`, {
      headers: { Accept: "image/*" },
    });
  } catch {
    return NextResponse.json(
      { error: "image unavailable" },
      { status: 502, headers: { "Cache-Control": "public, max-age=60" } },
    );
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !upstream.body || !contentType.startsWith("image/")) {
    return NextResponse.json(
      { error: "image unavailable" },
      {
        status: upstream.status === 404 ? 404 : 502,
        headers: { "Cache-Control": "public, max-age=60" },
      },
    );
  }

  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": CACHE_CONTROL,
    "CDN-Cache-Control": CACHE_CONTROL,
  });
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);

  return new NextResponse(upstream.body, { status: 200, headers });
}
