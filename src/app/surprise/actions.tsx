"use server";

import {
  discoverMovies,
  fetchMovieDetails,
  fetchMovieGenres,
  fetchSimilarMovies,
  fetchMovieVideos,
} from "@/lib/api/tmdb";
import { DiscoverParams } from "@/lib/api/types";
import { assessBotRisk } from "@/lib/bot-protection";
import { Movie } from "@/types/movies";

export async function getGenres() {
  try {
    const { genres } = await fetchMovieGenres();
    return genres;
  } catch {
    return [];
  }
}

/**
 * Taste pools for random mode, based on Erfan's own taste:
 *  - ~40% chaotic/absurdist comedy (Comedy; his examples are well-known
 *    hits, so a solid rating + vote-count floor keeps obscure/weak
 *    titles out; calm/emotional comedy is the risk TMDB genres can't
 *    fully filter).
 *  - ~60% dark/intelligent "masterpiece" tier (Sweeney Todd, The Wolf
 *    of Wall Street, Odyssey): mostly Thriller/Mystery/Crime, sometimes
 *    high-rated Drama (dialogue-driven films like 12 Angry Men). High
 *    rating bar + substantial vote-count floor + sorting by rating, so
 *    picks are widely acclaimed rather than merely popular or obscure.
 * In genre mode the user's chosen genre wins; only the quality floors
 * and seen-exclusion still apply.
 */
interface TastePool {
  label: string;
  withGenres: string;
  voteAverageGte: number;
  voteCountGte: number;
  sortBy: string;
  maxPage: number;
}

function pickTastePool(): TastePool {
  if (Math.random() < 0.4) {
    return {
      label: "کمدی آشوبناک",
      withGenres: "35", // Comedy
      voteAverageGte: 6.8,
      voteCountGte: 1000,
      sortBy: "popularity.desc",
      maxPage: 30,
    };
  }
  if (Math.random() < 0.75) {
    return {
      label: "تیره و هوشمند",
      withGenres: "53|9648|80", // Thriller OR Mystery OR Crime
      voteAverageGte: 7.3,
      voteCountGte: 1500,
      sortBy: "vote_average.desc",
      maxPage: 15,
    };
  }
  return {
    label: "درام هوشمند",
    withGenres: "18", // Drama, only the highly rated ones
    voteAverageGte: 7.5,
    voteCountGte: 1500,
    sortBy: "vote_average.desc",
    maxPage: 15,
  };
}

// Special dropdown option «فیلم هندی»: TMDB has no Indian genre, so it
// is a sentinel id (mirrored in page.tsx) that filters discover by
// origin country instead of genre.
const INDIAN_FILM_ID = -1;
const VALID_GENRE_IDS = new Set([
  INDIAN_FILM_ID,
  28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749,
  878, 10770, 53, 10752, 37,
]);

function validMovieIds(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > 2000) return null;
  const ids = value.filter(
    (id): id is number =>
      Number.isSafeInteger(id) && id > 0 && id <= 100_000_000,
  );
  return ids.length === value.length ? ids : null;
}

export async function getRandomMovie(
  rawGenreId?: number,
  rawExcludeIds: number[] = [],
) {
  const genreId =
    rawGenreId === undefined || VALID_GENRE_IDS.has(rawGenreId)
      ? rawGenreId
      : undefined;
  const excludeIds = validMovieIds(rawExcludeIds);
  if (!excludeIds) return null;
  const botDecision = await assessBotRisk("pick", { setDeviceCookie: true });
  if (botDecision.mode !== "allow") {
    return {
      challengeRequired: true as const,
      mode: botDecision.mode,
      retryAfterSeconds: botDecision.retryAfterSeconds,
    };
  }
  const pool = genreId ? null : pickTastePool();
  const indian = genreId === INDIAN_FILM_ID;
  const params: DiscoverParams = {
    sort_by: pool ? pool.sortBy : "popularity.desc",
    "vote_average.gte": pool ? pool.voteAverageGte : genreId === 35 ? 6.5 : 7,
    // Indian pool is small (54 films at 300 votes); 100 keeps ~177
    // well-rated titles so picks do not repeat constantly.
    "vote_count.gte": pool ? pool.voteCountGte : indian ? 100 : 300,
    with_genres: pool
      ? pool.withGenres
      : indian
        ? undefined
        : String(genreId),
    with_origin_country: indian ? "IN" : undefined,
    page: 1,
  };
  try {
    // First call to get total pages
    const initial = await discoverMovies(params);
    if (initial.total_results === 0) return null;

    // Random page within the pool's top range (genre mode: up to 50,
    // wider than the original 20 so it is not only the most famous
    // titles; the rating/vote floors above keep the quality up).
    const maxPage = Math.min(initial.total_pages, pool ? pool.maxPage : 50);
    const excluded = new Set(excludeIds);

    // Pick a random page, skipping already-seen films; retry a few pages
    // in case a whole page happens to be seen already. TMDB has no
    // Persian translation for some titles and returns the English title
    // even under fa-IR, so keep drawing until the pick actually has a
    // Persian title; otherwise the first film on entering the page (or
    // after choosing a genre) can show up fully English. The first
    // non-Persian candidate is kept as a fallback so a pick is still
    // returned if no translated title turns up.
    const hasPersianTitle = (title: string) =>
      /[\u0600-\u06FF]/.test(title);
    let movie: Movie | undefined;
    let fallback: Movie | undefined;
    for (let attempt = 0; attempt < 10 && !movie; attempt++) {
      const randomPage = Math.floor(Math.random() * maxPage) + 1;
      const data = await discoverMovies({ ...params, page: randomPage });
      const candidates = data.results.filter((m) => !excluded.has(m.id));
      if (candidates.length === 0) continue;
      const persian = candidates.filter((m) => hasPersianTitle(m.title));
      if (persian.length > 0) {
        movie = persian[Math.floor(Math.random() * persian.length)];
      } else if (!fallback) {
        fallback =
          candidates[Math.floor(Math.random() * candidates.length)];
      }
    }
    movie = movie ?? fallback;

    if (!movie) return null;

    // Fetch rich details
    const [details, videos] = await Promise.all([
      fetchMovieDetails(movie.id),
      fetchMovieVideos(movie.id),
    ]);

    const trailer =
      videos.results.find(
        (v) => v.site === "YouTube" && v.type === "Trailer" && v.official,
      ) ??
      videos.results.find(
        (v) => v.site === "YouTube" && v.type === "Trailer",
      ) ??
      videos.results.find((v) => v.site === "YouTube");

    return {
      movie: details,
      trailerKey: trailer?.key ?? null,
      tastePool: pool?.label ?? null,
    };
  } catch {
    // Most likely a missing/invalid TMDB API key; UI shows a hint.
    return null;
  }
}

/**
 * «فیلم‌های مشابه» for the current pick. Called separately after the
 * pick renders, so it never delays the main suggestion. Seen films
 * (and the pick itself) are excluded.
 */
export async function getSimilarMovies(
  movieId: number,
  rawExcludeIds: number[] = [],
) {
  const excludeIds = validMovieIds(rawExcludeIds);
  if (
    !excludeIds ||
    !Number.isSafeInteger(movieId) ||
    movieId <= 0 ||
    movieId > 100_000_000
  ) {
    return [];
  }
  const botDecision = await assessBotRisk("similar", { record: false });
  if (botDecision.mode !== "allow") return [];
  try {
    const excluded = new Set(excludeIds);
    const similar = await fetchSimilarMovies(movieId);
    return similar
      .filter((movie) => !excluded.has(movie.id))
      .slice(0, 12)
      .map((movie) => ({
        id: movie.id,
        title: movie.title,
        posterPath: movie.poster_path,
        rating: movie.vote_average,
        year: movie.release_date ?? "",
      }));
  } catch {
    return [];
  }
}
