import AmbientBackground from "@/components/blocks/AmbientBackground";
import { BotChallengeProvider } from "@/components/bot/bot-challenge";
import Footer from "@/components/blocks/Footer";
import MotionProvider from "@/components/motion-provider";
import Header from "@/components/blocks/Header";
import { cn } from "@/lib/utils";
import { Metadata } from "next";
import { DM_Sans, Inter, Vazirmatn } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-display" });
// Vazirmatn for Persian text; next/font self-hosts it on our own domain,
// so Iranian users never fetch fonts from Google directly.
const vazirmatn = Vazirmatn({
  subsets: ["arabic"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://filmchin.buildlog.cv"),
  title: "فیلم‌چین | Filmchin",
  description: "پیشنهاد فیلم تصادفی و بر اساس ژانر، بدون فیلم‌هایی که دیدی",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" className="dark">
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          dmSans.variable,
          vazirmatn.variable,
        )}
      >
        <MotionProvider>
          <BotChallengeProvider>
            <AmbientBackground />
            <div className="relative z-10 flex min-h-screen w-full flex-col pt-16">
              <Header />
              {children}
              <Footer />
            </div>
          </BotChallengeProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
