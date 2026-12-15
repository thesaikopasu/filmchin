// Sizes are deliberately light for Iranian mobile networks: posters are
// displayed at ~160-288px and backdrops sit under dark gradients, so w342/
// w780 are plenty and roughly halve the bytes vs w500/w1280.
// Posters go through our own domain (see src/app/api/image) so browsers
// never talk to image.tmdb.org and Vercel image optimization is not used.
export const TMDB_IMAGE_BASE = "/api/image";

export const IMAGE_SIZES = {
  backdrop: {
    small: `${TMDB_IMAGE_BASE}/w300`,
    medium: `${TMDB_IMAGE_BASE}/w780`,
    large: `${TMDB_IMAGE_BASE}/w780`,
    original: `${TMDB_IMAGE_BASE}/w780`,
  },
  poster: {
    small: `${TMDB_IMAGE_BASE}/w185`,
    medium: `${TMDB_IMAGE_BASE}/w342`,
    large: `${TMDB_IMAGE_BASE}/w342`,
    original: `${TMDB_IMAGE_BASE}/w342`,
  },
  profile: {
    small: `${TMDB_IMAGE_BASE}/w185`,
    medium: `${TMDB_IMAGE_BASE}/w342`,
    original: `${TMDB_IMAGE_BASE}/w342`,
  },
  logo: {
    small: `${TMDB_IMAGE_BASE}/w92`,
    medium: `${TMDB_IMAGE_BASE}/w154`,
  },
} as const;

export const PAGE_SIZE = 20;

export const YOUTUBE_EMBED_BASE = "https://www.youtube.com/embed";
