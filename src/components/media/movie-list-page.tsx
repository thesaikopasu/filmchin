import { MediaCard } from "@/components/media/media-card";
import { Movie } from "@/types/movies";
import { ChevronDown } from "lucide-react";
import Link from "next/link";

interface MovieListPageProps {
  title: string;
  description: string;
  movies: Movie[];
  /** Current accumulated page count (1-based). */
  page: number;
  totalPages: number;
  /** Route of this list, used for the load-more link. */
  basePath: string;
}

/**
 * Full-list page behind a home section title (e.g. «پربازدید امروز»).
 * «بیشتر» accumulates the next TMDB page via ?page=N so browsing
 * never loses the films already on screen.
 */
export function MovieListPage({
  title,
  description,
  movies,
  page,
  totalPages,
  basePath,
}: MovieListPageProps) {
  const hasMore = page < totalPages;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-2xl font-bold text-primary sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground sm:text-base">
        {description}
      </p>

      {movies.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          فیلمی پیدا نشد.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-5 lg:grid-cols-5 xl:grid-cols-6">
          {movies.map((movie, i) => (
            <MediaCard
              key={movie.id}
              id={movie.id}
              title={movie.title}
              posterPath={movie.poster_path}
              rating={movie.vote_average}
              year={movie.release_date}
              mediaType="movie"
              index={i % 20}
            />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="mt-10 flex justify-center">
          <Link
            href={`${basePath}?page=${page + 1}`}
            scroll={false}
            className="glass inline-flex h-12 items-center gap-2 rounded-xl px-8 text-base font-semibold transition hover:border-primary/50 hover:text-primary active:scale-[0.98]"
          >
            بیشتر
            <ChevronDown className="h-5 w-5" />
          </Link>
        </div>
      )}
    </main>
  );
}

/** Parse ?page= into a safe accumulated page count (TMDB caps at 500). */
export function parseListPage(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(Math.floor(page), 20);
}
