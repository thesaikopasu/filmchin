export default function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-background">
      <div
        dir="ltr"
        className="mx-auto flex max-w-screen-xl flex-col items-center justify-between gap-1 px-4 py-5 text-center text-sm text-muted-foreground/60 sm:flex-row sm:px-8 sm:text-left"
      >
        <p className="flex min-h-11 items-center sm:min-h-0">
          made by&nbsp;
          <a
            href="https://github.com/thesaikopasu"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center px-1 font-semibold text-foreground/80 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:px-0"
          >
            Erfan
          </a>
        </p>
        <p className="flex min-h-11 items-center sm:min-h-0">
          powered by TMDB &amp; Screenbox
        </p>
      </div>
    </footer>
  );
}
