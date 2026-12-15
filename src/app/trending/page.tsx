import {
  MovieListPage,
  parseListPage,
} from "@/components/media/movie-list-page";
import { fetchTrending } from "@/lib/api/tmdb";
import { Movie } from "@/types/movies";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "پربازدید امروز | فیلم‌چین",
  description: "فیلم‌هایی که امروز بیشتر از همه دیده و دنبال شده‌اند.",
};

export default async function TrendingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const page = parseListPage((await searchParams).page);

  const responses = await Promise.all(
    Array.from({ length: page }, (_, i) =>
      fetchTrending("movie", "day", i + 1),
    ),
  );
  const seen = new Set<number>();
  const movies = responses
    .flatMap((r) => r.results as Movie[])
    .filter((movie) => {
      if (seen.has(movie.id)) return false;
      seen.add(movie.id);
      return true;
    });

  return (
    <MovieListPage
      title="پربازدید امروز"
      description="فیلم‌هایی که امروز بیشتر از همه دیده و دنبال شده‌اند."
      movies={movies}
      page={page}
      totalPages={responses[0]?.total_pages ?? page}
      basePath="/trending"
    />
  );
}
