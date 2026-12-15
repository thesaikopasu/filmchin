"use client";

import { useBotChallenge } from "@/components/bot/bot-challenge";
import { MediaCard } from "@/components/media/media-card";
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
import { motion } from "framer-motion";
import { ChevronDown, Dice5, Eye, Loader2, Shuffle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { getGenres, getRandomMovie, getSimilarMovies } from "./actions";

// Special «فیلم هندی» dropdown option; sentinel id mirrored in
// actions.tsx, where it filters TMDB discover by origin country.
const INDIAN_FILM_ID = -1;

interface MovieResult {
  movie: MovieDetails;
  trailerKey: string | null;
  tastePool: string | null;
}

function SurprisePageInner() {
  const [genres, setGenres] = useState<Genre[]>([]);
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"random" | "genre">(
    searchParams.get("mode") === "genre" ? "genre" : "random",
  );
  const [selectedGenre, setSelectedGenre] = useState<number | undefined>();
  const [result, setResult] = useState<MovieResult | null>(null);
  const [botError, setBotError] = useState("");
  const { requestChallenge } = useBotChallenge();
  const [isPending, startTransition] = useTransition();
  const [hasLoaded, setHasLoaded] = useState(false);
  // Poster/backdrop fade in once loaded instead of popping in.
  const [loadedPoster, setLoadedPoster] = useState<string | null>(null);
  const [loadedBackdrop, setLoadedBackdrop] = useState<string | null>(null);
  const [similar, setSimilar] = useState<
    Awaited<ReturnType<typeof getSimilarMovies>>
  >([]);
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
      setBotError("");
      let data = await getRandomMovie(
        mode === "genre" ? selectedGenre : undefined,
        excludeIds,
      );
      if (data && "challengeRequired" in data) {
        if (data.mode === "block") {
          setBotError(
            "به‌خاطر درخواست‌های غیرعادی، انتخاب فیلم موقتاً محدود شده. چند دقیقه دیگه دوباره تلاش کن.",
          );
          setHasLoaded(true);
          return;
        }
        const solved = await requestChallenge("pick", data.mode);
        if (!solved) {
          setBotError("برای ادامه، بررسی امنیتی رو کامل کن.");
          setHasLoaded(true);
          return;
        }
        data = await getRandomMovie(
          mode === "genre" ? selectedGenre : undefined,
          excludeIds,
        );
      }
      const movieData =
        data && "movie" in data && data.movie
          ? {
              movie: data.movie,
              trailerKey: data.trailerKey,
              tastePool: data.tastePool,
            }
          : null;
      // Start fetching poster/backdrop immediately so they are already
      // downloading while React renders the card.
      if (movieData?.movie.poster_path) {
        const img = new window.Image();
        img.src = getPosterURL(movieData.movie.poster_path, "large");
      }
      if (movieData?.movie.backdrop_path) {
        const img = new window.Image();
        img.src = getBackdropURL(movieData.movie.backdrop_path, "large");
      }
      setResult(movieData);
      setHasLoaded(true);
    });
  }, [mode, requestChallenge, selectedGenre, seenIdsKey]);

  // «فیلم‌های مشابه» loads after the pick is on screen; it never
  // blocks or delays the main suggestion.
  const pickedId = result?.movie.id;
  useEffect(() => {
    setSimilar([]);
    if (!pickedId) return;
    let cancelled = false;
    const excludeIds = seenIdsKey ? seenIdsKey.split(",").map(Number) : [];
    getSimilarMovies(pickedId, excludeIds).then((movies) => {
      if (!cancelled) setSimilar(movies);
    });
    return () => {
      cancelled = true;
    };
    // seenIdsKey intentionally omitted: refetching on every «دیدمش»
    // is wasteful; seen titles are filtered out at render below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedId]);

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
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/25">
              <Dice5 className="h-6 w-6 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-bold text-foreground">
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
            className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50"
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
        <div className="glass inline-flex gap-1 rounded-full p-1">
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
                "relative min-h-11 rounded-full px-6 py-2 text-sm font-semibold transition-colors duration-300",
                mode === option.value
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:bg-white/10 hover:text-foreground",
              )}
            >
              {mode === option.value && (
                <motion.span
                  layoutId="surprise-mode-pill"
                  className="absolute inset-0 rounded-full bg-primary shadow-md shadow-primary/25"
                  transition={{
                    type: "spring",
                    stiffness: 480,
                    damping: 42,
                    mass: 0.9,
                  }}
                />
              )}
              <span className="relative z-10">{option.label}</span>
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
                className="glass flex h-12 w-full animate-fade-in items-center justify-between gap-2 rounded-xl px-4 text-base font-medium transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:max-w-sm"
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
                  className="min-h-11 cursor-pointer rounded-lg px-3 text-base focus:bg-accent focus:text-accent-foreground"
                >
                  فیلم هندی
                </DropdownMenuRadioItem>
                {genres.map((genre) => (
                  <DropdownMenuRadioItem
                    key={genre.id}
                    value={String(genre.id)}
                    className="min-h-11 cursor-pointer rounded-lg px-3 text-base focus:bg-accent focus:text-accent-foreground"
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
        <div
          aria-hidden
          className="mt-6 flex animate-pulse flex-col gap-6 rounded-3xl border border-white/10 bg-muted/40 p-5 sm:flex-row sm:gap-8 sm:p-8"
        >
          <div className="mx-auto aspect-[2/3] w-40 shrink-0 rounded-2xl bg-white/[0.06] sm:mx-0 sm:w-52" />
          <div className="flex-1 space-y-4 py-2">
            <div className="h-6 w-24 rounded-full bg-white/[0.06]" />
            <div className="h-10 w-3/4 rounded-lg bg-white/[0.06]" />
            <div className="h-4 w-1/3 rounded bg-white/[0.06]" />
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full rounded bg-white/[0.06]" />
              <div className="h-4 w-5/6 rounded bg-white/[0.06]" />
              <div className="h-4 w-2/3 rounded bg-white/[0.06]" />
            </div>
          </div>
        </div>
      )}

      {result && (
        <motion.section
          key={result.movie.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: isPending ? 0.4 : 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-6 overflow-hidden rounded-3xl border border-white/10 bg-muted/40 shadow-2xl shadow-black/50 ring-1 ring-white/[0.04]"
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
                onLoad={() => setLoadedBackdrop(result.movie.backdrop_path)}
                onError={() => setLoadedBackdrop(result.movie.backdrop_path)}
                className={cn(
                  "object-cover transition-opacity duration-700",
                  loadedBackdrop === result.movie.backdrop_path
                    ? "opacity-100"
                    : "opacity-0",
                )}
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
                className="relative mx-auto shrink-0 sm:mx-0"
              >
                <span aria-hidden="true" className="poster-glow" />
                <div className="relative aspect-[2/3] w-40 overflow-hidden rounded-2xl bg-muted shadow-2xl ring-1 ring-white/15 transition-transform hover:scale-[1.02] sm:w-52">
                  <Image
                    src={getPosterURL(result.movie.poster_path, "large")}
                    alt={result.movie.title}
                    fill
                    priority
                    fetchPriority="high"
                    onLoad={() => setLoadedPoster(result.movie.poster_path)}
                    onError={() => setLoadedPoster(result.movie.poster_path)}
                    className={cn(
                      "object-cover transition-opacity duration-500",
                      loadedPoster === result.movie.poster_path
                        ? "opacity-100"
                        : "opacity-0",
                    )}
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
                  <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">{result.tastePool}</Badge>
                )}
              </div>

              <div>
                <Link href={`/movies/${result.movie.id}`}>
                  <h2 className="font-display text-3xl font-bold leading-relaxed text-white transition-colors hover:text-primary sm:text-4xl">
                    {result.movie.title}
                  </h2>
                </Link>

                {result.movie.original_title &&
                  result.movie.original_title !== result.movie.title && (
                    <p
                      dir="ltr"
                      className="mt-1 text-right text-base font-bold tracking-wide text-white/70"
                    >
                      {result.movie.original_title}
                    </p>
                  )}
              </div>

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
                  <Badge
                    key={genre.id}
                    variant="outline"
                    className="border-purple-400/30 bg-purple-500/10 text-purple-200"
                  >
                    {genre.name}
                  </Badge>
                ))}
              </div>

              {result.movie.overview && (
                <p className="max-w-3xl text-[15px] leading-9 text-white/85 sm:text-base sm:leading-9">
                  {result.movie.overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={shuffle}
                  disabled={isPending}
                  className="flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50"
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
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:border-primary/40 hover:bg-white/10 active:scale-95"
                >
                  <Eye className="h-4 w-4" />
                  دیدمش
                </button>
                <Link
                  href={`/movies/${result.movie.id}`}
                  className="flex min-h-11 items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:border-purple-400/40 hover:bg-purple-500/10 active:scale-95"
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
        </motion.section>
      )}

      {/* Similar films for the current pick */}
      {result &&
        similar.filter((m) => !seenItems.some((s) => s.id === m.id)).length >
          0 && (
          <motion.section
            key={`similar-${result.movie.id}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: isPending ? 0.4 : 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8"
          >
            <h2 className="text-xl font-bold text-primary sm:text-2xl">
              فیلم‌های مشابه
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              اگه این فیلم رو دوست داشتی، اینا رو هم ببین.
            </p>
            <div
              className="-mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8"
              style={{ scrollbarWidth: "none" }}
            >
              {similar
                .filter((m) => !seenItems.some((s) => s.id === m.id))
                .map((movie, i) => (
                  <div key={movie.id} className="w-32 shrink-0 sm:w-36">
                    <MediaCard
                      id={movie.id}
                      title={movie.title}
                      posterPath={movie.posterPath}
                      rating={movie.rating}
                      year={movie.year}
                      mediaType="movie"
                      index={i}
                    />
                  </div>
                ))}
            </div>
          </motion.section>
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
            {botError ||
              "فیلمی پیدا نشد. یا فیلترها رو عوض کن، یا کلید API تی‌ام‌دی‌بی (MOVIE_DB_API_KEY) تنظیم نشده."}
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

export default function SurprisePage() {
  return (
    <Suspense>
      <SurprisePageInner />
    </Suspense>
  );
}
