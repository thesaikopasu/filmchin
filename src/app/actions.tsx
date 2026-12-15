"use server";

import { fetchPopularMovies, fetchTrending } from "@/lib/api/tmdb";

// Home is intentionally calm: picker entry plus two rows only.
export async function getHomePageData() {
  const [trendingDay, popular] = await Promise.all([
    fetchTrending("all", "day"),
    fetchPopularMovies(1),
  ]);

  return {
    trendingDay: trendingDay.results,
    popularMovies: popular.results,
  };
}
