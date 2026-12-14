import { Genre } from "@/types/common";

/**
 * Persian genre names. TMDB returns genre names in English even with
 * language=fa-IR, so Filmchin translates them by TMDB genre id
 * (movie and TV ids), falling back to the English name map and then
 * to whatever TMDB sent.
 */
const GENRE_FA_BY_ID: Record<number, string> = {
  // Movie genres
  28: "اکشن",
  12: "ماجراجویی",
  16: "انیمیشن",
  35: "کمدی",
  80: "جنایی",
  99: "مستند",
  18: "درام",
  10751: "خانوادگی",
  14: "فانتزی",
  36: "تاریخی",
  27: "ترسناک",
  10402: "موسیقی",
  9648: "معمایی",
  10749: "عاشقانه",
  878: "علمی‌تخیلی",
  10770: "تلویزیونی",
  53: "هیجان‌انگیز",
  10752: "جنگی",
  37: "وسترن",
  // TV-only genres
  10759: "اکشن و ماجراجویی",
  10762: "کودکان",
  10763: "اخبار",
  10764: "واقع‌نما",
  10765: "علمی‌تخیلی و فانتزی",
  10766: "اپرای روزانه",
  10767: "تاک‌شو",
  10768: "جنگی و سیاسی",
};

const GENRE_FA_BY_NAME: Record<string, string> = {
  Action: "اکشن",
  Adventure: "ماجراجویی",
  Animation: "انیمیشن",
  Comedy: "کمدی",
  Crime: "جنایی",
  Documentary: "مستند",
  Drama: "درام",
  Family: "خانوادگی",
  Fantasy: "فانتزی",
  History: "تاریخی",
  Horror: "ترسناک",
  Music: "موسیقی",
  Mystery: "معمایی",
  Romance: "عاشقانه",
  "Science Fiction": "علمی‌تخیلی",
  "TV Movie": "تلویزیونی",
  Thriller: "هیجان‌انگیز",
  War: "جنگی",
  Western: "وسترن",
  "Action & Adventure": "اکشن و ماجراجویی",
  Kids: "کودکان",
  News: "اخبار",
  Reality: "واقع‌نما",
  "Sci-Fi & Fantasy": "علمی‌تخیلی و فانتزی",
  Soap: "اپرای روزانه",
  Talk: "تاک‌شو",
  "War & Politics": "جنگی و سیاسی",
};

/** Persian name for a genre id and/or English name; unknown stays as-is. */
export function persianGenreName(id?: number, name?: string): string {
  if (id !== undefined && GENRE_FA_BY_ID[id]) return GENRE_FA_BY_ID[id];
  if (name && GENRE_FA_BY_NAME[name]) return GENRE_FA_BY_NAME[name];
  return name ?? "";
}

export function localizeGenre(genre: Genre): Genre {
  return { ...genre, name: persianGenreName(genre.id, genre.name) };
}

export function localizeGenres(genres: Genre[]): Genre[] {
  return genres.map(localizeGenre);
}
