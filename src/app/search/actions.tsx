"use server";

import { fetchMovieGenres, searchMulti, searchPerson } from "@/lib/api/tmdb";
import { assessBotRisk } from "@/lib/bot-protection";
import { redirect } from "next/navigation";

function normalizeSearchQuery(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const query = value.trim().replace(/\s+/g, " ");
  return query && query.length <= 100 ? query : null;
}

export async function search(formData: FormData) {
  const query = normalizeSearchQuery(formData.get("query"));
  if (query) {
    redirect(`/search?query=${encodeURIComponent(query)}`);
  }
}

export async function getSearchResults(rawQuery: string, rawPage: number = 1) {
  const query = normalizeSearchQuery(rawQuery);
  const page =
    Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 500
      ? rawPage
      : 1;
  if (!query) {
    return {
      results: [],
      actors: [],
      totalPages: 0,
      totalResults: 0,
      genres: [],
      challengeRequired: false as const,
      challengeMode: undefined,
    };
  }
  const botDecision = await assessBotRisk("search");
  if (botDecision.mode !== "allow") {
    return {
      results: [],
      actors: [],
      totalPages: 0,
      totalResults: 0,
      genres: [],
      challengeRequired: true as const,
      challengeMode: botDecision.mode,
    };
  }
  const [results, genresData, people] = await Promise.all([
    searchMulti(query, page),
    fetchMovieGenres(),
    // Actors get their own section below movies/TV. A dedicated person
    // search keeps it populated even when titles dominate multi-search;
    // if it fails, the rest of the results still render.
    searchPerson(query).catch(() => null),
  ]);

  const seen = new Set<number>();
  const actors = (people?.results ?? [])
    .filter((person) => person.known_for_department === "Acting")
    .filter((person) => {
      if (seen.has(person.id)) return false;
      seen.add(person.id);
      return true;
    })
    .slice(0, 10);

  return {
    results: results.results,
    actors,
    totalPages: results.total_pages,
    totalResults: results.total_results,
    genres: genresData.genres,
    challengeRequired: false as const,
    challengeMode: undefined,
  };
}
