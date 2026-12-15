import { Actor, ActorMovieCredits, PersonSearchResult } from "@/types/actors";
import { Genre } from "@/types/common";
import { Credits } from "@/types/credits";
import { Movie, MovieDetails, MovieVideos } from "@/types/movies";
import { ReviewsResponse } from "@/types/review";
import { SeasonDetails, TVShow, TVShowDetails } from "@/types/tv";
import { localizeGenres } from "@/lib/genres-fa";
import {
  CollectionDetails,
  DiscoverParams,
  PersonImages,
  StreamingProvider,
  TMDBError,
  TMDBPaginatedResponse,
  WatchProvidersResponse,
} from "./types";

const BASE_URL = process.env.MOVIE_DB_URL ?? "https://api.themoviedb.org/3";
const API_KEY = process.env.MOVIE_DB_API_KEY ?? "";

class TMDBClientError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "TMDBClientError";
  }
}

export async function tmdbFetch<T>(
  path: string,
  params?: Record<string, string>,
): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", API_KEY);
  // Filmchin shows film information in Persian. TMDB returns Persian
  // titles/overviews for many titles under fa-IR (genre names stay
  // English; see @/lib/genres-fa). Callers may override the language.
  url.searchParams.set("language", "fa-IR");

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
  }

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
    },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    const error: TMDBError = await response.json().catch(() => ({
      status_code: response.status,
      status_message: response.statusText,
      success: false,
    }));
    throw new TMDBClientError(error.status_code, error.status_message);
  }

  return response.json() as Promise<T>;
}

// ── Trending ──

export async function fetchTrending(
  mediaType: "all" | "movie" | "tv" = "all",
  timeWindow: "day" | "week" = "day",
  page: number = 1,
): Promise<TMDBPaginatedResponse<Movie | TVShow>> {
  return tmdbFetch(`/trending/${mediaType}/${timeWindow}`, {
    page: String(page),
  });
}

// ── Movies ──

export async function fetchPopularMovies(
  page: number = 1,
): Promise<TMDBPaginatedResponse<Movie>> {
  return tmdbFetch("/movie/popular", { page: String(page) });
}

export async function fetchUpcomingMovies(
  page: number = 1,
): Promise<TMDBPaginatedResponse<Movie>> {
  return tmdbFetch("/movie/upcoming", { page: String(page) });
}

export async function fetchMovieDetails(id: number): Promise<MovieDetails> {
  const details = await tmdbFetch<MovieDetails>(`/movie/${id}`);
  details.genres = localizeGenres(details.genres ?? []);
  // Persian overview is missing for less-known titles; fall back to the
  // English synopsis instead of showing a blank one (title stays Persian).
  if (!details.overview?.trim()) {
    const english = await tmdbFetch<MovieDetails>(`/movie/${id}`, {
      language: "en-US",
    }).catch(() => null);
    if (english?.overview) details.overview = english.overview;
    if (!details.tagline && english?.tagline)
      details.tagline = english.tagline;
  }
  return details;
}

export async function fetchMovieCredits(id: number): Promise<Credits> {
  return tmdbFetch(`/movie/${id}/credits`);
}

export async function fetchMovieVideos(id: number): Promise<MovieVideos> {
  return tmdbFetch(`/movie/${id}/videos`);
}

export async function fetchMovieReviews(
  id: number,
  page: number = 1,
): Promise<ReviewsResponse> {
  return tmdbFetch(`/movie/${id}/reviews`, { page: String(page) });
}

export async function fetchMovieRecommendations(
  id: number,
): Promise<TMDBPaginatedResponse<Movie>> {
  return tmdbFetch(`/movie/${id}/recommendations`);
}

export async function fetchMovieSimilar(
  id: number,
): Promise<TMDBPaginatedResponse<Movie>> {
  return tmdbFetch(`/movie/${id}/similar`);
}

/**
 * «فیلم‌های مشابه»: TMDB recommendations (based on user behaviour,
 * usually the strongest matches) merged with similar (genre/keyword
 * based), deduped, recommendations first. Obscure titles with almost
 * no votes are dropped so the row stays recognisable.
 */
export async function fetchSimilarMovies(id: number): Promise<Movie[]> {
  const [recommendations, similar] = await Promise.all([
    fetchMovieRecommendations(id).catch(() => null),
    fetchMovieSimilar(id).catch(() => null),
  ]);
  const seen = new Set<number>([id]);
  const merged: Movie[] = [];
  for (const movie of [
    ...(recommendations?.results ?? []),
    ...(similar?.results ?? []),
  ]) {
    if (seen.has(movie.id) || !movie.poster_path) continue;
    if ((movie.vote_count ?? 0) < 50) continue;
    seen.add(movie.id);
    merged.push(movie);
  }
  return merged;
}

export async function fetchMovieWatchProviders(
  id: number,
): Promise<WatchProvidersResponse> {
  return tmdbFetch(`/movie/${id}/watch/providers`);
}

// ── TV Shows ──

export async function fetchPopularTVShows(
  page: number = 1,
): Promise<TMDBPaginatedResponse<TVShow>> {
  return tmdbFetch("/tv/popular", { page: String(page) });
}

export async function fetchTVShowDetails(id: number): Promise<TVShowDetails> {
  const details = await tmdbFetch<TVShowDetails>(`/tv/${id}`);
  details.genres = localizeGenres(details.genres ?? []);
  if (!details.overview?.trim()) {
    const english = await tmdbFetch<TVShowDetails>(`/tv/${id}`, {
      language: "en-US",
    }).catch(() => null);
    if (english?.overview) details.overview = english.overview;
    if (!details.tagline && english?.tagline)
      details.tagline = english.tagline;
  }
  return details;
}

export async function fetchTVCredits(id: number): Promise<Credits> {
  return tmdbFetch(`/tv/${id}/credits`);
}

export async function fetchTVVideos(id: number): Promise<MovieVideos> {
  return tmdbFetch(`/tv/${id}/videos`);
}

export async function fetchTVReviews(
  id: number,
  page: number = 1,
): Promise<ReviewsResponse> {
  return tmdbFetch(`/tv/${id}/reviews`, { page: String(page) });
}

export async function fetchTVRecommendations(
  id: number,
): Promise<TMDBPaginatedResponse<TVShow>> {
  return tmdbFetch(`/tv/${id}/recommendations`);
}

export async function fetchTVSimilar(
  id: number,
): Promise<TMDBPaginatedResponse<TVShow>> {
  return tmdbFetch(`/tv/${id}/similar`);
}

/** «سریال‌های مشابه»: recommendations merged with similar, deduped. */
export async function fetchSimilarTVShows(id: number): Promise<TVShow[]> {
  const [recommendations, similar] = await Promise.all([
    fetchTVRecommendations(id).catch(() => null),
    fetchTVSimilar(id).catch(() => null),
  ]);
  const seen = new Set<number>([id]);
  const merged: TVShow[] = [];
  for (const show of [
    ...(recommendations?.results ?? []),
    ...(similar?.results ?? []),
  ]) {
    if (seen.has(show.id) || !show.poster_path) continue;
    if ((show.vote_count ?? 0) < 50) continue;
    seen.add(show.id);
    merged.push(show);
  }
  return merged;
}

export async function fetchTVWatchProviders(
  id: number,
): Promise<WatchProvidersResponse> {
  return tmdbFetch(`/tv/${id}/watch/providers`);
}

export async function fetchTVSeasonDetails(
  tvId: number,
  seasonNumber: number,
): Promise<SeasonDetails> {
  const season = await tmdbFetch<SeasonDetails>(
    `/tv/${tvId}/season/${seasonNumber}`,
  );
  // Episode overviews are often untranslated under fa-IR; fill the
  // gaps from English instead of showing blanks (names stay as-is).
  const missing =
    !season.overview?.trim() ||
    (season.episodes ?? []).some((ep) => !ep.overview?.trim());
  if (missing) {
    const english = await tmdbFetch<SeasonDetails>(
      `/tv/${tvId}/season/${seasonNumber}`,
      { language: "en-US" },
    ).catch(() => null);
    if (english) {
      if (!season.overview?.trim()) season.overview = english.overview;
      const byNumber = new Map(
        (english.episodes ?? []).map((ep) => [ep.episode_number, ep]),
      );
      for (const episode of season.episodes ?? []) {
        if (!episode.overview?.trim()) {
          episode.overview =
            byNumber.get(episode.episode_number)?.overview ?? "";
        }
      }
    }
  }
  return season;
}

// ── Genres ──

export async function fetchMovieGenres(): Promise<{ genres: Genre[] }> {
  const data = await tmdbFetch<{ genres: Genre[] }>("/genre/movie/list");
  return { genres: localizeGenres(data.genres) };
}

export async function fetchTVGenres(): Promise<{ genres: Genre[] }> {
  const data = await tmdbFetch<{ genres: Genre[] }>("/genre/tv/list");
  return { genres: localizeGenres(data.genres) };
}

// ── Search & Discover ──

export async function searchMulti(
  query: string,
  page: number = 1,
): Promise<TMDBPaginatedResponse<Movie | TVShow>> {
  return tmdbFetch("/search/multi", {
    query,
    page: String(page),
    include_adult: "false",
  });
}

export async function searchPerson(
  query: string,
  page: number = 1,
): Promise<TMDBPaginatedResponse<PersonSearchResult>> {
  return tmdbFetch("/search/person", {
    query,
    page: String(page),
    include_adult: "false",
  });
}

export async function discoverMovies(
  params: DiscoverParams,
): Promise<TMDBPaginatedResponse<Movie>> {
  const queryParams: Record<string, string> = {};
  if (params.page) queryParams.page = String(params.page);
  if (params.sort_by) queryParams.sort_by = params.sort_by;
  if (params.with_genres) queryParams.with_genres = params.with_genres;
  if (params.primary_release_year)
    queryParams.primary_release_year = String(params.primary_release_year);
  if (params["primary_release_date.gte"])
    queryParams["primary_release_date.gte"] =
      params["primary_release_date.gte"];
  if (params["primary_release_date.lte"])
    queryParams["primary_release_date.lte"] =
      params["primary_release_date.lte"];
  if (params["vote_average.gte"])
    queryParams["vote_average.gte"] = String(params["vote_average.gte"]);
  if (params["vote_average.lte"])
    queryParams["vote_average.lte"] = String(params["vote_average.lte"]);
  if (params["vote_count.gte"])
    queryParams["vote_count.gte"] = String(params["vote_count.gte"]);
  if (params.with_original_language)
    queryParams.with_original_language = params.with_original_language;
  if (params.with_origin_country)
    queryParams.with_origin_country = params.with_origin_country;
  if (params.with_watch_providers)
    queryParams.with_watch_providers = params.with_watch_providers;
  if (params.watch_region)
    queryParams.watch_region = params.watch_region;

  return tmdbFetch("/discover/movie", queryParams);
}

export async function discoverTV(
  params: DiscoverParams,
): Promise<TMDBPaginatedResponse<TVShow>> {
  const queryParams: Record<string, string> = {};
  if (params.page) queryParams.page = String(params.page);
  if (params.sort_by) queryParams.sort_by = params.sort_by;
  if (params.with_genres) queryParams.with_genres = params.with_genres;
  if (params["vote_average.gte"])
    queryParams["vote_average.gte"] = String(params["vote_average.gte"]);

  return tmdbFetch("/discover/tv", queryParams);
}

// ── Collections ──

export async function fetchCollection(
  id: number,
): Promise<CollectionDetails> {
  return tmdbFetch(`/collection/${id}`);
}

// ── Watch Providers ──

export async function fetchAvailableProviders(
  region: string = "US",
): Promise<StreamingProvider[]> {
  const data = await tmdbFetch<{ results: StreamingProvider[] }>(
    "/watch/providers/movie",
    { watch_region: region },
  );
  return data.results;
}

// ── People ──

export async function fetchActorDetails(id: number): Promise<Actor> {
  return tmdbFetch(`/person/${id}`);
}

export async function fetchActorMovieCredits(
  id: number,
): Promise<ActorMovieCredits> {
  return tmdbFetch(`/person/${id}/movie_credits`);
}

export async function fetchActorImages(id: number): Promise<PersonImages> {
  return tmdbFetch(`/person/${id}/images`);
}
