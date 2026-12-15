import { MediaCard } from "@/components/media/media-card";
import { MediaCarousel } from "@/components/media/media-carousel";
import { getBackdropURL } from "@/lib/movies";
import { Movie } from "@/types/movies";
import { TVShow } from "@/types/tv";
import { Dice5, Layers } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getHomePageData } from "./actions";

function isMovie(item: Movie | TVShow): item is Movie {
  return "title" in item;
}

function renderCarouselItems(items: (Movie | TVShow)[]) {
  return items.slice(0, 12).map((item, i) => {
    const isMovieItem = isMovie(item);
    return (
      <div key={item.id} className="w-[140px] shrink-0 sm:w-[185px]">
        <MediaCard
          id={item.id}
          title={isMovieItem ? item.title : item.name}
          posterPath={item.poster_path}
          rating={item.vote_average}
          year={
            isMovieItem ? item.release_date : (item as TVShow).first_air_date
          }
          mediaType={isMovieItem ? "movie" : "tv"}
          index={i}
        />
      </div>
    );
  });
}

export default async function Home() {
  const { trendingDay, popularMovies } = await getHomePageData();
  const heroBackdrop = trendingDay.find((item) => item.backdrop_path);

  return (
    <main className="flex flex-1 flex-col">
      {/* Filmchin entry: the picker is the product, so it comes first. */}
      <section className="px-4 pt-6 sm:px-8 sm:pt-10">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
          {heroBackdrop?.backdrop_path && (
            <Image
              src={getBackdropURL(heroBackdrop.backdrop_path, "large")}
              alt=""
              fill
              priority
              fetchPriority="high"
              className="object-cover opacity-40"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
          <span
            aria-hidden="true"
            className="poster-glow"
            style={{ inset: "-6rem 18%" }}
          />
          <div className="relative flex flex-col items-center gap-4 px-6 py-14 text-center sm:py-20">
            <h1 className="text-3xl font-bold leading-relaxed sm:text-4xl">
              امشب چی ببینیم؟
            </h1>
            <p className="max-w-md text-base leading-8 text-white/70">
              فیلم‌چین برات انتخاب می‌کنه؛ تصادفی، یا از ژانری که دوست داری.
              فیلم‌هایی که دیدی هم پیشنهاد نمی‌شن.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/surprise"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98]"
              >
                <Dice5 className="h-5 w-5" />
                یه فیلم برام بچین
              </Link>
              <Link
                href="/surprise?mode=genre"
                className="glass inline-flex h-12 items-center gap-2 rounded-xl px-6 text-base font-semibold transition hover:border-purple-400/50 hover:text-purple-300 active:scale-[0.98]"
              >
                <Layers className="h-5 w-5" />
                انتخاب ژانر
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-12 py-12">
        <MediaCarousel title="پربازدید امروز" viewAllHref="/trending">
          {renderCarouselItems(trendingDay)}
        </MediaCarousel>

        <MediaCarousel title="فیلم‌های محبوب" viewAllHref="/popular">
          {renderCarouselItems(popularMovies)}
        </MediaCarousel>
      </div>
    </main>
  );
}
