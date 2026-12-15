import { IMAGE_SIZES } from "./constants";

export function humanizeDuration(duration: number): string {
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  const fa = (n: number) => n.toLocaleString("fa-IR");
  if (hours === 0) return `${fa(minutes)} دقیقه`;
  if (minutes === 0) return `${fa(hours)} ساعت`;
  return `${fa(hours)} ساعت و ${fa(minutes)} دقیقه`;
}

export function getBackdropURL(
  path: string | null,
  size: keyof typeof IMAGE_SIZES.backdrop = "large",
): string {
  if (!path) return "";
  return `${IMAGE_SIZES.backdrop[size]}${path}`;
}

export function getPosterURL(
  path: string | null,
  size: keyof typeof IMAGE_SIZES.poster = "medium",
): string {
  if (!path) return "";
  return `${IMAGE_SIZES.poster[size]}${path}`;
}

export function getProfileURL(
  path: string | null,
  size: keyof typeof IMAGE_SIZES.profile = "medium",
): string {
  if (!path) return "";
  return `${IMAGE_SIZES.profile[size]}${path}`;
}

export function getLogoURL(
  path: string | null,
  size: keyof typeof IMAGE_SIZES.logo = "small",
): string {
  if (!path) return "";
  return `${IMAGE_SIZES.logo[size]}${path}`;
}

export function formatDate(dateString: string): string {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatYear(dateString: string): string {
  if (!dateString) return "";
  return new Date(dateString).getFullYear().toString();
}

/**
 * TMDB season names come back as "Season 1" / "Specials" even under
 * fa-IR; show them in Persian. Custom names are kept as-is.
 */
export function persianSeasonName(
  name: string,
  seasonNumber: number,
): string {
  if (/^season \d+$/i.test(name.trim())) {
    return `فصل ${seasonNumber.toLocaleString("fa-IR")}`;
  }
  if (/^specials$/i.test(name.trim())) return "قسمت‌های ویژه";
  return name;
}
