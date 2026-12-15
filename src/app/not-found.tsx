import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard, Dice5, Home } from "lucide-react";

export const metadata: Metadata = {
  title: "صفحه پیدا نشد | فیلم‌چین",
  description: "این صفحه در فیلم‌چین پیدا نشد.",
  robots: { index: false, follow: false },
};

const filmHoles = Array.from({ length: 14 }, (_, index) => index);

function FilmStripHoles({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-5 flex justify-between ${className}`}
    >
      {filmHoles.map((hole) => (
        <span
          key={hole}
          className="h-2.5 w-1.5 rounded-[3px] bg-white/12 sm:h-3 sm:w-2"
        />
      ))}
    </div>
  );
}

export default function NotFound() {
  return (
    <main
      dir="rtl"
      className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 sm:py-14"
    >
      <section className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-card/70 px-6 py-12 text-center shadow-2xl backdrop-blur-xl sm:px-12 sm:py-16">
        <span
          aria-hidden="true"
          className="poster-glow"
          style={{ inset: "-7rem 12%" }}
        />
        <FilmStripHoles className="top-4" />
        <FilmStripHoles className="bottom-4" />

        <div className="relative">
          <p className="mx-auto inline-flex rounded-full border border-purple-400/25 bg-purple-500/10 px-4 py-1.5 text-sm font-semibold text-purple-200">
            صحنه‌ی حذف‌شده
          </p>

          <div
            aria-hidden="true"
            dir="ltr"
            className="mt-8 flex items-center justify-center gap-3 sm:gap-5"
          >
            <span className="bg-gradient-to-b from-emerald-200 to-primary bg-clip-text text-7xl font-black leading-none text-transparent drop-shadow-[0_0_28px_rgba(52,211,153,0.22)] sm:text-8xl">
              ۴
            </span>
            <span className="flex h-20 w-20 -rotate-3 items-center justify-center rounded-[1.4rem] border border-purple-400/30 bg-purple-500/10 shadow-[0_0_45px_rgba(168,85,247,0.18)] sm:h-24 sm:w-24">
              <Clapperboard className="h-10 w-10 text-purple-300 sm:h-12 sm:w-12" />
            </span>
            <span className="bg-gradient-to-b from-purple-200 to-purple-500 bg-clip-text text-7xl font-black leading-none text-transparent drop-shadow-[0_0_28px_rgba(168,85,247,0.22)] sm:text-8xl">
              ۴
            </span>
          </div>

          <h1 className="mt-8 text-3xl font-bold leading-relaxed sm:text-4xl">
            این صحنه توی فیلم نبود
          </h1>
          <p className="mx-auto mt-4 max-w-md leading-8 text-muted-foreground">
            صفحه‌ای که دنبالشی پیدا نشد؛ شاید آدرسش اشتباهه یا این صحنه از
            نسخه‌ی نهایی حذف شده.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/surprise"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98] sm:w-auto"
            >
              <Dice5 className="h-5 w-5" />
              یه فیلم برام بچین
            </Link>
            <Link
              href="/"
              className="glass inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 font-semibold transition hover:border-purple-400/50 hover:text-purple-300 active:scale-[0.98] sm:w-auto"
            >
              <Home className="h-5 w-5" />
              رفتن به خانه
            </Link>
          </div>

          <p className="mt-6 text-sm leading-7 text-white/45">
            اگه دنبال فیلم یا بازیگر خاصی بودی، از جست‌وجوی بالای صفحه پیداش کن.
          </p>
        </div>
      </section>
    </main>
  );
}
