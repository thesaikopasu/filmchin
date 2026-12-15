"use server";

import { searchMulti } from "@/lib/api/tmdb";
import { assessBotRisk } from "@/lib/bot-protection";
import { Movie } from "@/types/movies";

export interface SeenCandidate {
  id: number;
  title: string;
  originalTitle: string;
  posterPath: string | null;
  year: string;
}

function toCandidate(movie: Movie): SeenCandidate {
  return {
    id: movie.id,
    // Persian title under fa-IR; original title kept alongside so an
    // English query is still recognisable in the results.
    title: movie.title,
    originalTitle: movie.original_title,
    posterPath: movie.poster_path,
    year: movie.release_date ? movie.release_date.slice(0, 4) : "",
  };
}

async function searchMovies(query: string): Promise<SeenCandidate[]> {
  const data = await searchMulti(query);
  return data.results
    .filter((r): r is Movie => r.media_type === "movie")
    .map(toCandidate);
}

/** Search movies by name for the seen-films picker. */
export async function searchSeenCandidates(
  rawQuery: string,
): Promise<{
  results: SeenCandidate[];
  error: boolean;
  challengeRequired?: boolean;
  challengeMode?: "invisible" | "checkbox" | "block";
}> {
  const query =
    typeof rawQuery === "string" ? rawQuery.trim().replace(/\s+/g, " ") : "";
  if (!query || query.length > 100) return { results: [], error: false };
  const botDecision = await assessBotRisk("seen_search", {
    setDeviceCookie: true,
  });
  if (botDecision.mode !== "allow") {
    return {
      results: [],
      error: false,
      challengeRequired: true,
      challengeMode: botDecision.mode,
    };
  }
  try {
    return { results: await searchMovies(query), error: false };
  } catch {
    // Most likely a missing/invalid TMDB API key.
    return { results: [], error: true };
  }
}

/**
 * Match a pasted plain-text list (one title per line, already cleaned
 * client-side) against TMDB and return the best/first movie match per line.
 */
export async function matchSeenTitles(rawTitles: string[]): Promise<{
  matched: SeenCandidate[];
  notFound: string[];
  error: boolean;
  challengeRequired?: boolean;
  challengeMode?: "invisible" | "checkbox" | "block";
}> {
  if (!Array.isArray(rawTitles) || rawTitles.length > 100) {
    return { matched: [], notFound: [], error: true };
  }
  const titles = rawTitles
    .filter((title): title is string => typeof title === "string")
    .map((title) => title.trim().replace(/\s+/g, " "))
    .filter((title) => title.length > 0 && title.length <= 200);
  if (titles.length !== rawTitles.length) {
    return { matched: [], notFound: [], error: true };
  }
  const botDecision = await assessBotRisk("seen_import", {
    setDeviceCookie: true,
    weight: titles.length > 50 ? 20 : titles.length > 20 ? 10 : 0,
  });
  if (botDecision.mode !== "allow") {
    return {
      matched: [],
      notFound: [],
      error: false,
      challengeRequired: true,
      challengeMode: botDecision.mode,
    };
  }
  const matched: SeenCandidate[] = [];
  const notFound: string[] = [];

  for (const title of titles) {
    try {
      // A trailing "(2003)" is a year hint: search the bare title, then
      // prefer the result from that year so remakes don't win by default.
      const yearMatch = title.match(/\s*\((19|20)\d{2}\)\s*$/);
      const year = yearMatch ? yearMatch[0].match(/\d{4}/)?.[0] : undefined;
      const query = yearMatch ? title.slice(0, yearMatch.index).trim() : title;
      const results = await searchMovies(query);
      if (results.length > 0) {
        matched.push(
          (year && results.find((r) => r.year === year)) || results[0],
        );
      } else {
        notFound.push(title);
      }
    } catch {
      return { matched, notFound, error: true };
    }
  }

  return { matched, notFound, error: false };
}
