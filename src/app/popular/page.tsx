import {
  MovieListPage,
  parseListPage,
} from "@/components/media/movie-list-page";
import { fetchPopularMovies } from "@/lib/api/tmdb";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "فیلم‌های محبوب | فیلم‌چین",
  description: "محبوب‌ترین فیلم‌ها بر اساس TMDB.",
};

export default async function PopularPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const page = parseListPage((await searchParams).page);

  const responses = await Promise.all(
    Array.from({ length: page }, (_, i) => fetchPopularMovies(i + 1)),
  );
  const seen = new Set<number>();
  const movies = responses
    .flatMap((r) => r.results)
    .filter((movie) => {
      if (seen.has(movie.id)) return false;
      seen.add(movie.id);
      return true;
    });

  return (
    <MovieListPage
      title="فیلم‌های محبوب"
      description="محبوب‌ترین فیلم‌ها بر اساس TMDB."
      movies={movies}
      page={page}
      totalPages={responses[0]?.total_pages ?? page}
      basePath="/popular"
    />
  );
}
