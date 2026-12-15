"use client";

import { RatingBadge } from "@/components/media/rating-badge";
import { VideoPlayer } from "@/components/media/video-player";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSeen } from "@/hooks/use-seen";
import { getBackdropURL, getPosterURL, humanizeDuration } from "@/lib/movies";
import { cn } from "@/lib/utils";
import { Genre } from "@/types/common";
import { MovieDetails } from "@/types/movies";
import { ChevronDown, Dice5, Eye, Loader2, Shuffle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { getGenres, getRandomMovie } from "./actions";

// Special «فیلم هندی» dropdown option; sentinel id mirrored in
// actions.tsx, where it filters TMDB discover by origin country.
const INDIAN_FILM_ID = -1;

interface MovieResult {
  movie: MovieDetails;
  trailerKey: string | null;
  tastePool: string | null;
}

export default function SurprisePage() {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [mode, setMode] = useState<"random" | "genre">("random");
  const [selectedGenre, setSelectedGenre] = useState<number | undefined>();
  const [result, setResult] = useState<MovieResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const [hasLoaded, setHasLoaded] = useState(false);
  const { items: seenItems, add: addSeen } = useSeen();
  const seenIdsKey = seenItems.map((i) => i.id).join(",");

  useEffect(() => {
    getGenres().then(setGenres);
  }, []);

  const shuffle = useCallback(() => {
    // Genre mode needs a genre first; random mode picks from taste pools.
    if (mode === "genre" && selectedGenre === undefined) return;
    const excludeIds = seenIdsKey ? seenIdsKey.split(",").map(Number) : [];
    startTransition(async () => {
      const data = await getRandomMovie(
        mode === "genre" ? selectedGenre : undefined,
        excludeIds,
      );
      // Start fetching poster/backdrop immediately so they are already
      // downloading while React renders the card.
      if (data?.movie.poster_path) {
        const img = new window.Image();
        img.src = getPosterURL(data.movie.poster_path, "large");
      }
      if (data?.movie.backdrop_path) {
        const img = new window.Image();
        img.src = getBackdropURL(data.movie.backdrop_path, "large");
      }
      setResult(data);
      setHasLoaded(true);
    });
  }, [mode, selectedGenre, seenIdsKey]);

  // Auto-shuffle on first load and filter change
  useEffect(() => {
    shuffle();
  }, [shuffle]);

  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-8">
      {/* Header area */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber/20">
              <Dice5 className="h-6 w-6 text-amber" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-bold text-primary">
                فیلم‌چین
              </h1>
              <p className="text-sm text-muted-foreground">
                {mode === "random"
                  ? "تصادفی، ولی بر اساس سلیقه‌ت؛ دیده‌ها هم حذف می‌شن."
                  : "یه ژانر انتخاب کن تا از همون ژانر پیشنهاد بدم."}
              </p>
            </div>
          </div>

          <button
            onClick={shuffle}
            disabled={isPending}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-amber px-5 py-3 font-semibold text-amber-foreground transition-all hover:bg-amber/90 active:scale-95 disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Shuffle className="h-5 w-5" />
            )}
            یه فیلم دیگه
          </button>
        </div>

        {/* Mode toggle: random (taste pools) vs genre */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "random", label: "تصادفی" },
              { value: "genre", label: "ژانر" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              onClick={() => {
                setMode(option.value);
                if (option.value === "genre" && selectedGenre === undefined) {
                  setResult(null);
                  setHasLoaded(false);
                }
              }}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                mode === option.value
                  ? "bg-primary text-primary-foreground"
                  : "glass hover:bg-white/10",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {/* Genre filter (genre mode only): one dropdown row, phone-friendly */}
        {mode === "genre" && (
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={genres.length === 0}
                aria-label="انتخاب ژانر"
                className="glass flex h-12 w-full items-center justify-between gap-2 rounded-xl px-4 text-base font-medium transition-colors hover:bg-white/10 disabled:opacity-50 sm:max-w-sm"
              >
                <span className={selectedGenre === undefined ? "text-muted-foreground" : undefined}>
                  {selectedGenre === INDIAN_FILM_ID
                    ? "فیلم هندی"
                    : (genres.find((genre) => genre.id === selectedGenre)
                        ?.name ??
                      (genres.length === 0
                        ? "در حال بارگذاری ژانرها…"
                        : "انتخاب ژانر"))}
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="max-h-[60vh] w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-xl p-1.5"
            >
              <DropdownMenuRadioGroup
                value={selectedGenre === undefined ? "" : String(selectedGenre)}
                onValueChange={(value) => setSelectedGenre(Number(value))}
              >
                <DropdownMenuRadioItem
                  value={String(INDIAN_FILM_ID)}
                  className="min-h-11 cursor-pointer rounded-lg px-3 text-base"
                >
                  فیلم هندی
                </DropdownMenuRadioItem>
                {genres.map((genre) => (
                  <DropdownMenuRadioItem
                    key={genre.id}
                    value={String(genre.id)}
                    className="min-h-11 cursor-pointer rounded-lg px-3 text-base"
                  >
                    {genre.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Result */}
      {isPending && !hasLoaded && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
        </div>
      )}

      {result && (
        <section
          className={cn(
            "relative mt-6 overflow-hidden rounded-3xl border border-white/10 bg-muted/40 transition-opacity duration-500",
            isPending ? "opacity-40" : "opacity-100",
          )}
        >
          {/* Backdrop */}
          {result.movie.backdrop_path && (
            <>
              <Image
                src={getBackdropURL(result.movie.backdrop_path, "large")}
                alt=""
                fill
                priority
                fetchPriority="high"
                className="object-cover"
                sizes="(max-width: 1152px) 100vw, 1152px"
              />
              <div className="absolute inset-0 bg-background/70" />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
            </>
          )}

          {/* Content in normal flow: nothing absolute, nothing overlaps */}
          <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:gap-8 sm:p-8">
            {result.movie.poster_path && (
              <Link
                href={`/movies/${result.movie.id}`}
                className="mx-auto shrink-0 sm:mx-0"
              >
                <div className="relative aspect-[2/3] w-40 overflow-hidden rounded-xl bg-muted shadow-2xl transition-transform hover:scale-[1.02] sm:w-52">
                  <Image
                    src={getPosterURL(result.movie.poster_path, "large")}
                    alt={result.movie.title}
                    fill
                    priority
                    fetchPriority="high"
                    className="object-cover"
                    sizes="208px"
                  />
                </div>
              </Link>
            )}

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <RatingBadge rating={result.movie.vote_average} size="lg" />
                <span className="text-sm text-white/60">
                  {result.movie.vote_count.toLocaleString("fa-IR")} رأی
                </span>
                {result.tastePool && (
                  <Badge variant="secondary">{result.tastePool}</Badge>
                )}
              </div>

              <Link href={`/movies/${result.movie.id}`}>
                <h2 className="font-display text-3xl font-bold leading-snug text-white transition-colors hover:text-primary sm:text-4xl">
                  {result.movie.title}
                </h2>
              </Link>

              {result.movie.original_title &&
                result.movie.original_title !== result.movie.title && (
                  <p dir="auto" className="text-sm text-white/50">
                    {result.movie.original_title}
                  </p>
                )}

              {result.movie.tagline && (
                <p className="text-base italic text-white/60">
                  {result.movie.tagline}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 text-sm text-white/50">
                {result.movie.release_date && (
                  <span>
                    {new Date(result.movie.release_date).getFullYear()}
                  </span>
                )}
                {result.movie.runtime > 0 && (
                  <>
                    <span>&#183;</span>
                    <span>{humanizeDuration(result.movie.runtime)}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {result.movie.genres.map((genre) => (
                  <Badge key={genre.id} variant="secondary">
                    {genre.name}
                  </Badge>
                ))}
              </div>

              {result.movie.overview && (
                <p className="max-w-3xl text-sm leading-8 text-white/80 sm:text-base">
                  {result.movie.overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={shuffle}
                  disabled={isPending}
                  className="flex items-center gap-2 rounded-lg bg-amber px-5 py-2.5 text-sm font-semibold text-amber-foreground transition-colors hover:bg-amber/90 disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Shuffle className="h-4 w-4" />
                  )}
                  یه فیلم دیگه
                </button>
                <button
                  onClick={() =>
                    addSeen({
                      id: result.movie.id,
                      title: result.movie.title,
                      posterPath: result.movie.poster_path,
                      year: result.movie.release_date
                        ? result.movie.release_date.slice(0, 4)
                        : "",
                    })
                  }
                  className="flex items-center gap-2 rounded-lg bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <Eye className="h-4 w-4" />
                  دیدمش
                </button>
                <Link
                  href={`/movies/${result.movie.id}`}
                  className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  جزئیات فیلم
                </Link>
                <VideoPlayer
                  videoKey={result.trailerKey}
                  title={`${result.movie.title} - Trailer`}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Genre mode, nothing picked yet */}
      {mode === "genre" && selectedGenre === undefined && !result && (
        <div className="flex items-center justify-center p-8 py-20">
          <p className="text-lg text-muted-foreground">
            اول یه ژانر از بالا انتخاب کن.
          </p>
        </div>
      )}

      {/* No results state */}
      {!isPending && hasLoaded && !result && (
        <div className="flex flex-col items-center justify-center gap-4 p-8 py-20">
          <p className="text-center text-lg text-muted-foreground">
            فیلمی پیدا نشد. یا فیلترها رو عوض کن، یا کلید API تی‌ام‌دی‌بی
            (MOVIE_DB_API_KEY) تنظیم نشده.
          </p>
          <button
            onClick={() => {
              setMode("random");
              setSelectedGenre(undefined);
            }}
            className="rounded-lg bg-secondary px-4 py-2 text-sm hover:bg-secondary/80"
          >
            برگرد به تصادفی
          </button>
        </div>
      )}
    </main>
  );
}
