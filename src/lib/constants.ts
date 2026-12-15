// Posters go through our own domain (see src/app/api/image) so browsers
// never talk to image.tmdb.org and Vercel image optimization is not used.
export const TMDB_IMAGE_BASE = "/api/image";

export const IMAGE_SIZES = {
  backdrop: {
    small: `${TMDB_IMAGE_BASE}/w300`,
    medium: `${TMDB_IMAGE_BASE}/w780`,
    large: `${TMDB_IMAGE_BASE}/w1280`,
    original: `${TMDB_IMAGE_BASE}/w1280`,
  },
  poster: {
    small: `${TMDB_IMAGE_BASE}/w185`,
    medium: `${TMDB_IMAGE_BASE}/w342`,
    large: `${TMDB_IMAGE_BASE}/w500`,
    original: `${TMDB_IMAGE_BASE}/w500`,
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
