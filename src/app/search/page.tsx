import { BotChallengeGate } from "@/components/bot/bot-challenge";
import { MediaCard } from "@/components/media/media-card";
import { getProfileURL } from "@/lib/movies";
import { Movie } from "@/types/movies";
import { TVShow } from "@/types/tv";
import { Search, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getSearchResults } from "./actions";

interface Props {
  searchParams: Promise<{ query?: string; page?: string }>;
}

export default async function SearchPage({ searchParams }: Props) {
  const { query, page } = await searchParams;

  if (!query) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
        <Search className="h-16 w-16 text-muted-foreground/30" />
        <h1 className="font-display text-2xl font-bold text-primary">
          Search
        </h1>
        <p className="text-sm text-muted-foreground">
          Find movies, TV shows, and people.
        </p>
        <form action="/search" className="mt-2 w-full max-w-md">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground/40" />
            <input
              type="search"
              name="query"
              placeholder="Search movies, TV shows..."
              autoFocus
              className="h-12 w-full rounded-xl border border-white/[0.06] bg-white/[0.04] pl-12 pr-4 text-sm outline-none placeholder:text-muted-foreground/30 focus:border-primary/30 focus:bg-white/[0.06]"
            />
          </div>
        </form>
      </main>
    );
  }

  const data = await getSearchResults(query, Number(page) || 1);

  if (data.challengeRequired) {
    return (
      <main dir="rtl" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-12">
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold">یه بررسی کوتاه</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            برای ادامه‌ی جستجو، ثابت کن ربات نیستی.
          </p>
        </div>
        {data.challengeMode === "block" ? (
          <p className="max-w-md text-center leading-8 text-muted-foreground">
            به‌خاطر درخواست‌های غیرعادی، جستجو موقتاً محدود شده. چند دقیقه
            دیگه دوباره تلاش کن.
          </p>
        ) : (
          <BotChallengeGate action="search" mode={data.challengeMode} />
        )}
      </main>
    );
  }

  const movies = data.results.filter(
    (item): item is Movie =>
      (item as Movie & { media_type?: string }).media_type === "movie",
  );
  const tvShows = data.results.filter(
    (item): item is TVShow =>
      (item as TVShow & { media_type?: string }).media_type === "tv",
  );

  return (
    <main className="flex flex-1 flex-col gap-8 px-4 py-8 sm:px-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-primary">
          نتایج جستجو
        </h1>
        <p className="text-muted-foreground">
          {data.totalResults.toLocaleString("fa-IR")} نتیجه برای «{query}»
        </p>
      </div>

      {movies.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">فیلم‌ها</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {movies.map((movie, i) => (
              <MediaCard
                key={movie.id}
                id={movie.id}
                title={movie.title}
                posterPath={movie.poster_path}
                rating={movie.vote_average}
                year={movie.release_date}
                mediaType="movie"
                index={i}
              />
            ))}
          </div>
        </section>
      )}

      {tvShows.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">سریال‌ها</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {tvShows.map((show, i) => (
              <MediaCard
                key={show.id}
                id={show.id}
                title={show.name}
                posterPath={show.poster_path}
                rating={show.vote_average}
                year={show.first_air_date}
                mediaType="tv"
                index={i}
              />
            ))}
          </div>
        </section>
      )}

      {data.actors.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">بازیگران</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.actors.map((actor) => {
              const knownFor = (actor.known_for ?? [])
                .map((item) => item.title || item.name)
                .filter(Boolean)
                .slice(0, 2)
                .join("، ");
              return (
                <Link
                  key={actor.id}
                  href={`/actors/${actor.id}`}
                  className="group block"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-muted ring-1 ring-white/[0.06] transition-shadow duration-300 group-hover:shadow-xl group-hover:shadow-black/50 group-hover:ring-primary/35">
                    {actor.profile_path ? (
                      <Image
                        src={getProfileURL(actor.profile_path, "small")}
                        alt={actor.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                        loading="lazy"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted">
                        <User className="h-10 w-10 text-muted-foreground/40" />
                        <span className="text-sm text-muted-foreground">
                          بدون عکس
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="mt-2">
                    <p className="truncate text-sm font-medium">{actor.name}</p>
                    {knownFor && (
                      <p className="truncate text-xs text-muted-foreground">
                        {knownFor}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {data.totalResults === 0 && data.actors.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-16">
          <Search className="h-12 w-12 text-muted-foreground" />
          <p className="text-lg text-muted-foreground">
            برای «{query}» نتیجه‌ای پیدا نشد
          </p>
        </div>
      )}
    </main>
  );
}
