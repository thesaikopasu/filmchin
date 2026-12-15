"use client";

import { useBotChallenge } from "@/components/bot/bot-challenge";
import { useSeen } from "@/hooks/use-seen";
import { getPosterURL } from "@/lib/movies";
import { cn } from "@/lib/utils";
import { Check, Eye, Loader2, Search, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useState, useTransition } from "react";
import {
  matchSeenTitles,
  searchSeenCandidates,
  SeenCandidate,
} from "./actions";

/** Clean one pasted line: drop bullets/numbering and ratings; keep a trailing
 * year in parentheses so matching can pick the right remake/sequel. */
function cleanTitleLine(line: string): string {
  return line
    .trim()
    .replace(/^[-*•·]\s*/, "")
    .replace(/^\[[xX ]\]\s*/, "")
    .replace(/^\d+[.)\-:]\s*/, "")
    .replace(/\s*[-–—]\s*\d+(\.\d+)?\s*\/\s*(5|10)\s*$/, "")
    .replace(/\s*\d+(\.\d+)?\s*\/\s*(5|10)\s*$/, "")
    .replace(/\s*[★☆]+\s*$/, "")
    .trim();
}

export default function SeenPage() {
  const { items, add, addMany, remove, has } = useSeen();
  const { requestChallenge } = useBotChallenge();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SeenCandidate[]>([]);
  const [searchError, setSearchError] = useState(false);
  const [isSearching, startSearch] = useTransition();

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importReport, setImportReport] = useState<string | null>(null);
  const [isImporting, startImport] = useTransition();

  function handleSearch() {
    if (!query.trim()) return;
    startSearch(async () => {
      let response = await searchSeenCandidates(query);
      if (response.challengeRequired && response.challengeMode) {
        if (response.challengeMode === "block") {
          setSearchError(true);
          return;
        }
        const solved = await requestChallenge(
          "seen_search",
          response.challengeMode,
        );
        if (!solved) return;
        response = await searchSeenCandidates(query);
      }
      setResults(response.results);
      setSearchError(response.error);
    });
  }

  function handleImport() {
    const titles = importText
      .split("\n")
      .map(cleanTitleLine)
      .filter(Boolean);
    if (titles.length === 0) return;
    setImportReport(null);
    startImport(async () => {
      let response = await matchSeenTitles(titles);
      if (response.challengeRequired && response.challengeMode) {
        if (response.challengeMode === "block") {
          setImportReport(
            "به‌خاطر درخواست‌های غیرعادی، وارد کردن لیست موقتاً محدود شده. چند دقیقه دیگه دوباره تلاش کن.",
          );
          return;
        }
        const solved = await requestChallenge(
          "seen_import",
          response.challengeMode,
        );
        if (!solved) {
          setImportReport("برای وارد کردن لیست، بررسی امنیتی رو کامل کن.");
          return;
        }
        response = await matchSeenTitles(titles);
      }
      const { matched, notFound, error } = response;
      const added = addMany(matched);
      if (error) {
        setImportReport(
          "خطا در ارتباط با TMDB؛ احتمالاً کلید API تنظیم نشده. چیزی که تا قبل از خطا پیدا شد ثبت شد: " +
            `${added} فیلم.`,
        );
      } else {
        setImportReport(
          `${added} فیلم به دیده‌ها اضافه شد.` +
            (notFound.length > 0
              ? ` پیدا نشد: ${notFound.join("، ")}`
              : ""),
        );
        setImportText("");
      }
    });
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-4xl flex-1 space-y-10 px-4 pt-8 sm:px-8">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/25">
          <Eye className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">
            فیلم‌هایی که دیدم
          </h1>
          <p className="text-sm text-muted-foreground">
            این فیلم‌ها دیگه توی پیشنهاد تصادفی و ژانر نمیان.
          </p>
        </div>
      </div>

      {/* Search & add */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">افزودن با جستجو</h2>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="اسم فیلم رو بنویس…"
            className="h-12 min-w-0 basis-full rounded-xl border border-border bg-white/[0.04] px-4 text-base outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/60 focus:ring-2 focus:ring-ring/40 sm:basis-auto sm:flex-1"
          />
          <button
            onClick={handleSearch}
            disabled={isSearching}
            className="flex min-h-12 flex-1 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50 sm:flex-none"
          >
            {isSearching ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Search className="h-5 w-5" />
            )}
            جستجو
          </button>
          <button
            type="button"
            onClick={() => setShowImport((open) => !open)}
            aria-expanded={showImport}
            aria-controls="seen-text-import"
            className={cn(
              "glass flex min-h-12 flex-1 shrink-0 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition-all active:scale-95 sm:flex-none",
              showImport
                ? "border-purple-400/50 text-purple-300"
                : "hover:border-purple-400/50 hover:text-purple-300",
            )}
          >
            <Upload className="h-5 w-5" />
            وارد کردن از متن
          </button>
        </div>

        {showImport && (
          <div
            id="seen-text-import"
            className="glass animate-fade-in space-y-3 rounded-2xl p-4 sm:p-5"
          >
            <div>
              <h3 className="font-semibold">وارد کردن از متن</h3>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">
                لیست فیلم‌هات رو اینجا پیست کن، هر خط یک فیلم. خودکار
                پیداشون می‌کنم و به دیده‌ها اضافه می‌کنم.
              </p>
            </div>
            <textarea
              dir="auto"
              autoFocus
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={8}
              placeholder={"Fight Club\nParasite\n12 Angry Men"}
              className="w-full rounded-xl border border-border bg-white/[0.04] p-4 text-base leading-8 outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/60 focus:ring-2 focus:ring-ring/40"
            />
            <button
              onClick={handleImport}
              disabled={isImporting || !importText.trim()}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-50"
            >
              {isImporting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Upload className="h-5 w-5" />
              )}
              وارد کن
            </button>
            {importReport && <p className="text-sm">{importReport}</p>}
          </div>
        )}

        {searchError && (
          <p className="text-sm text-red-400">
            جستجو ناموفق بود؛ احتمالاً کلید API تی‌ام‌دی‌بی (MOVIE_DB_API_KEY)
            تنظیم نشده.
          </p>
        )}

        {results.length > 0 && (
          <ul className="space-y-2">
            {results.map((movie) => {
              const alreadySeen = has(movie.id);
              return (
                <li key={movie.id}>
                  <button
                    onClick={() => !alreadySeen && add(movie)}
                    disabled={alreadySeen}
                    className={cn(
                      "flex min-h-16 w-full items-center gap-3 rounded-xl border border-border bg-white/[0.02] p-2.5 text-start transition-colors",
                      alreadySeen
                        ? "opacity-50"
                        : "hover:border-primary/50 hover:bg-primary/[0.06]",
                    )}
                  >
                    {movie.posterPath ? (
                      <Image
                        src={getPosterURL(movie.posterPath, "small")}
                        alt=""
                        width={36}
                        height={54}
                        className="rounded"
                      />
                    ) : (
                      <span className="flex h-[54px] w-9 items-center justify-center rounded bg-white/[0.06] text-xs text-muted-foreground">
                        —
                      </span>
                    )}
                    <span className="flex-1">
                      <span dir="auto" className="block font-medium">
                        {movie.title}
                      </span>
                      {movie.originalTitle &&
                        movie.originalTitle !== movie.title && (
                          <span
                            dir="ltr"
                            className="block text-right text-xs font-bold text-muted-foreground"
                          >
                            {movie.originalTitle}
                          </span>
                        )}
                      {movie.year && (
                        <span className="text-xs text-muted-foreground">
                          {movie.year}
                        </span>
                      )}
                    </span>
                    {alreadySeen ? (
                      <span className="flex items-center gap-1 text-xs text-green-400">
                        <Check className="h-4 w-4" /> ثبت شده
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        کلیک کن تا ثبت بشه
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Seen list */}
      <section className="space-y-3 pb-12">
        <h2 className="text-lg font-semibold">
          دیده‌ها ({items.length.toLocaleString("fa-IR")})
        </h2>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            هنوز فیلمی ثبت نکردی.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {[...items].reverse().map((movie) => (
              <li
                key={movie.id}
                className="overflow-hidden rounded-2xl border border-border bg-white/[0.02] shadow-md shadow-black/30 transition-colors hover:border-primary/35"
              >
                {movie.posterPath ? (
                  <div className="relative aspect-[2/3]">
                    <Image
                      src={getPosterURL(movie.posterPath, "medium")}
                      alt={movie.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 50vw, 200px"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[2/3] items-center justify-center bg-white/[0.04] text-muted-foreground">
                    بدون پوستر
                  </div>
                )}
                <div className="flex items-start justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p dir="auto" className="truncate text-sm font-medium">
                      {movie.title}
                    </p>
                    {movie.year && (
                      <p className="text-xs text-muted-foreground">
                        {movie.year}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => remove(movie.id)}
                    aria-label={`حذف ${movie.title} از دیده‌ها`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
