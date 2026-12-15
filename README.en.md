# Filmchin 🎬

**What should we watch tonight?** Filmchin picks a film for you — randomly, but based on your taste. Films you have already seen are never suggested again.

🌐 Live: **[filmchin.buildlog.cv](https://filmchin.buildlog.cv)**

[README فارسی](README.md)

![Filmchin home page](docs/screenshots/home.jpg)

## What is Filmchin?

Filmchin (فیلم‌چین) is a Persian film picker for the moments when choosing a film is harder than watching one. Open the picker and it deals you a film; if you don't like it, hit «یه فیلم دیگه» ("another film"). Film information is in Persian, and the site is built for phones and for Iran's weak, filtered networks.

![Picking a film](docs/screenshots/pick.jpg)

## Features

- **Taste-weighted random picks:** roughly 60% dark, intelligent films ("masterpieces" — strong thriller, mystery, crime and drama) and 40% chaotic, unrestrained comedy, with rating and vote-count floors so weak films don't get suggested.
- **Genre picks:** choose a genre and get a film from that genre; there is also a dedicated «فیلم هندی» (Indian film) option.
- **Seen films (دیده‌ها):** register films you have seen by searching, or import a plain-text list in one go — numbering, bullets, ratings and years in the text are parsed automatically. Seen films are excluded from picks, and the «دیدمش» ("I've seen it") button removes a film from rotation on the spot.
- **Persian film information:** Persian title, Persian synopsis, Persian genre names, with the English title below the Persian one. Only films that have a Persian title are suggested.
- **Email-code login, no password:** enter your email, get a six-digit code, you're in. Guest mode works without an account, and your seen films merge into your account and sync across devices once you log in.
- **Mobile-first:** most users are on phones, so the layout, buttons and genre picker are designed for mobile.
- **Built for Iranian networks:** the user's browser only ever talks to the site's own domain. The server talks to TMDB, and posters are served light and long-cached from the site's own domain, so it opens on weak and filtered connections too.

<p align="center">
  <img src="docs/screenshots/pick-mobile.jpg" alt="Filmchin on a phone" width="300">
</p>

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19 |
| UI | Tailwind CSS 4, Vazirmatn font, Persian RTL |
| Film data | TMDB API |
| Database | Turso (libSQL) — SQLite for local development |
| Login email | Resend |
| Hosting | Vercel |

## Running locally

Prerequisites: Node.js 20+ and a [TMDB API key](https://www.themoviedb.org/settings/api).

```bash
git clone https://github.com/thesaikopasu/filmchin.git
cd filmchin
npm install
```

Create a `.env.local` file (see `.env.example`) with these variables:

| Variable | Description |
| --- | --- |
| `MOVIE_DB_URL` | TMDB API base URL: `https://api.themoviedb.org/3` |
| `MOVIE_DB_API_KEY` | TMDB API key (v3) |
| `DATABASE_URL` | Turso database URL (not needed locally; a SQLite file is created automatically) |
| `DATABASE_AUTH_TOKEN` | Turso database token |
| `RESEND_API_KEY` | Resend key for sending login codes (not needed locally; codes are printed to the server console) |
| `EMAIL_FROM` | Login email sender, e.g. `Filmchin <login@buildlog.cv>` |

Then:

```bash
npm run dev
```

and open [localhost:3000](http://localhost:3000).

## Deployment

The live site runs on Vercel, with its database on Turso and email through Resend. To deploy your own copy: import the project into Vercel, set the environment variables above, and connect your domain. For Iranian users, host outside Iran so the server can reach TMDB while users only connect to your domain.

## Credits

made by **[Erfan](https://github.com/thesaikopasu)** — powered by [TMDB](https://www.themoviedb.org) & [Screenbox](https://github.com/Lazhari/react-movies-finder)

Filmchin is built on the open-source Screenbox project, with the film picker, seen-films tracking, email-code login and Persian localisation added on top.

## Licence

The upstream Screenbox code is MIT-licensed; its full text remains in [LICENSE](LICENSE).

**Filmchin attribution requirement:** if you use Filmchin, or substantial parts of Erfan's additions to it, you must credit Erfan visibly on your site — for example, write **made by [Erfan](https://github.com/thesaikopasu)** linking to [Erfan's GitHub](https://github.com/thesaikopasu) or [filmchin.buildlog.cv](https://filmchin.buildlog.cv). See [LICENSE](LICENSE) and [NOTICE](NOTICE) for details.
