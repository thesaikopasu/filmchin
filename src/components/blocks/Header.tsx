"use client";

import AccountButton from "@/components/auth/account-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useWatchlist } from "@/hooks/use-watchlist";
import { cn } from "@/lib/utils";
import {
  Bookmark,
  ChevronLeft,
  Clapperboard,
  Clock,
  Dice5,
  Eye,
  Home,
  Layers,
  Menu,
  Search,
  Tv,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";

const navLinks = [
  { href: "/", label: "خانه", subtitle: "پیشنهادی و پرطرفدار", icon: Home, color: "bg-primary/15 text-primary" },
  { href: "/upcoming", label: "به‌زودی", subtitle: "فیلم‌های در راه", icon: Clock, color: "bg-purple-500/20 text-purple-400" },
  { href: "/tv", label: "سریال‌ها", subtitle: "سریال و قسمت‌ها", icon: Tv, color: "bg-purple-500/15 text-purple-300" },
  { href: "/genres", label: "ژانرها", subtitle: "مرور بر اساس دسته", icon: Layers, color: "bg-primary/15 text-primary" },
  { href: "/watchlist", label: "لیست تماشا", subtitle: "فیلم‌هایی که ذخیره کردی", icon: Bookmark, color: "bg-purple-500/15 text-purple-300" },
  { href: "/surprise", label: "فیلم‌چین", subtitle: "پیشنهاد تصادفی و ژانر", icon: Dice5, color: "bg-primary/15 text-primary" },
  { href: "/seen", label: "دیده‌ها", subtitle: "فیلم‌هایی که دیدم", icon: Eye, color: "bg-purple-500/20 text-purple-400" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { items: watchlistItems } = useWatchlist();
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const reduceMotion = useReducedMotion();
  // Optimistic active tab: set on tap so the coloured pill slides to the
  // new tab immediately instead of teleporting after navigation.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [sheetSelected, setSheetSelected] = useState<string | null>(null);
  const sheetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePath = pendingPath ?? pathname;

  // Once navigation lands, the real pathname takes over again.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setPendingPath(null);
  }

  useEffect(
    () => () => {
      if (sheetTimer.current) clearTimeout(sheetTimer.current);
    },
    [],
  );

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/search?query=${encodeURIComponent(query.trim())}`);
      setSearchOpen(false);
      setSheetOpen(false);
      setQuery("");
    }
  }

  return (
    <header
      dir="rtl"
      className={cn(
        "fixed top-0 z-50 w-full transition-all duration-300",
        isScrolled
          ? "bg-background/90 backdrop-blur-lg border-b border-border"
          : "bg-gradient-to-b from-background/80 to-transparent",
      )}
    >
      <nav className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between px-4 sm:px-8">
        <Link
          href="/"
          onClick={() => setPendingPath("/")}
          className="flex items-center gap-2 text-xl font-bold font-display text-foreground"
        >
          <Clapperboard className="h-5 w-5 text-primary" />
          <span className="hidden sm:inline">فیلم‌چین</span>
          <span className="sm:hidden">فیلم‌چین</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => {
            const isActive = activePath === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setPendingPath(link.href)}
                className={cn(
                  "relative rounded-full px-3 py-2 text-sm font-medium transition-colors duration-300 hover:text-foreground",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:bg-white/[0.05]",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    className="absolute inset-0 rounded-full bg-primary/12 ring-1 ring-primary/25"
                    transition={{
                      type: "spring",
                      stiffness: 480,
                      damping: 42,
                      mass: 0.9,
                    }}
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <AccountButton />
          {/* Desktop search */}
          <div className="hidden sm:block">
            {searchOpen ? (
              <form
                onSubmit={handleSearch}
                className="flex items-center gap-2"
              >
                <Input
                  type="search"
                  placeholder="جستجوی فیلم و سریال..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-64 bg-background/50"
                  autoFocus
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSearchOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </form>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSearchOpen(true)}
              >
                <Search className="h-5 w-5" />
              </Button>
            )}
          </div>

          {/* Mobile menu */}
          <Sheet
            open={sheetOpen}
            onOpenChange={(open) => {
              setSheetOpen(open);
              if (open) setSheetSelected(null);
            }}
          >
            <SheetTrigger asChild className="lg:hidden">
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              dir="rtl"
              side="bottom"
              className="h-[85vh] rounded-t-3xl p-0 [&>button:last-child]:hidden"
              aria-describedby={undefined}
            >
              <SheetTitle className="sr-only">ناوبری</SheetTitle>

              <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-start justify-between px-5 pt-6 pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-primary/60">
                      ناوبری
                    </p>
                    <h2 className="mt-0.5 text-xl font-bold">مرور</h2>
                  </div>
                  <SheetClose className="rounded-full bg-white/[0.06] p-2 hover:bg-white/10 transition-colors">
                    <X className="h-4 w-4 text-muted-foreground" />
                  </SheetClose>
                </div>

                {/* Search */}
                <div className="px-5 pb-5">
                  <form onSubmit={handleSearch}>
                    <div className="relative">
                      <Search className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/40" />
                      <Input
                        type="search"
                        placeholder="جستجوی فیلم و سریال..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="h-11 rounded-xl border-white/[0.06] bg-white/[0.04] pr-10 text-sm placeholder:text-muted-foreground/30 focus:border-primary/30 focus:bg-white/[0.06]"
                      />
                    </div>
                  </form>
                </div>

                {/* Section label */}
                <div className="px-5 pb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/40">
                    منو
                  </p>
                </div>

                {/* Nav links */}
                <nav className="flex-1 space-y-1 px-3">
                  {navLinks.map((link) => {
                    const Icon = link.icon;
                    const isActive = (sheetSelected ?? pathname) === link.href;
                    const isWatchlist = link.href === "/watchlist";
                    const subtitle =
                      isWatchlist && watchlistItems.length > 0
                        ? `${watchlistItems.length.toLocaleString("fa-IR")} فیلم ذخیره‌شده`
                        : link.subtitle;

                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={(e) => {
                          if (link.href === pathname || reduceMotion) {
                            setSheetOpen(false);
                            return;
                          }
                          // Let the coloured pill slide to the tapped tab
                          // first, then navigate and close the sheet.
                          e.preventDefault();
                          setSheetSelected(link.href);
                          setPendingPath(link.href);
                          if (sheetTimer.current)
                            clearTimeout(sheetTimer.current);
                          sheetTimer.current = setTimeout(() => {
                            router.push(link.href);
                            setSheetOpen(false);
                          }, 340);
                        }}
                        className={cn(
                          "relative flex items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors duration-300",
                          !isActive && "hover:bg-white/[0.03]",
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="mobile-nav-pill"
                            className="absolute inset-0 rounded-2xl bg-primary/12 ring-1 ring-primary/25"
                            transition={{
                              type: "spring",
                              stiffness: 480,
                              damping: 42,
                              mass: 0.9,
                            }}
                          />
                        )}
                        {/* Icon */}
                        <div
                          className={cn(
                            "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-300",
                            isActive ? "bg-primary text-primary-foreground" : link.color,
                          )}
                        >
                          <Icon className="h-[18px] w-[18px]" />
                        </div>

                        {/* Label + subtitle */}
                        <div className="relative z-10 min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-[15px] font-semibold leading-tight",
                              isActive
                                ? "text-primary"
                                : "text-foreground/90",
                            )}
                          >
                            {link.label}
                          </p>
                          {subtitle && (
                            <p className="mt-0.5 text-[12px] text-muted-foreground/50">
                              {subtitle}
                            </p>
                          )}
                        </div>

                        {/* Badge or chevron */}
                        {isWatchlist && watchlistItems.length > 0 ? (
                          <span className="relative z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                            {watchlistItems.length}
                          </span>
                        ) : (
                          <ChevronLeft
                            className={cn(
                              "relative z-10 h-4 w-4 shrink-0 transition-colors duration-300",
                              isActive
                                ? "text-primary"
                                : "text-muted-foreground/20",
                            )}
                          />
                        )}
                      </Link>
                    );
                  })}
                </nav>

                {/* Footer */}
                <div className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[12px] font-medium text-primary/40">
                        فیلم‌چین
                      </p>
                      <p className="text-[11px] text-muted-foreground/25">
                        پیشنهاد فیلم بر اساس سلیقه‌ت
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06]">
                        <Clapperboard className="h-3.5 w-3.5 text-muted-foreground/40" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
