"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  isStaleDeploymentError,
  reloadOnceForStaleDeployment,
  willReloadForStaleDeployment,
} from "@/lib/stale-deployment";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const stale = isStaleDeploymentError(error);
  // True while we auto-reload to pick up a newer deployment (the open tab
  // was running the previous version, whose Server Actions no longer exist).
  const [reloading] = useState(
    () => stale && willReloadForStaleDeployment(),
  );

  useEffect(() => {
    if (reloading) {
      reloadOnceForStaleDeployment();
    }
  }, [reloading]);

  if (reloading) {
    return (
      <main
        dir="rtl"
        className="flex flex-1 flex-col items-center justify-center gap-4 p-8"
      >
        <p className="text-muted-foreground text-center">
          نسخه‌ی جدید سایت اومده، دارم صفحه رو تازه می‌کنم…
        </p>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="flex flex-1 flex-col items-center justify-center gap-4 p-8"
    >
      <h1 className="text-3xl font-bold text-primary sm:text-4xl">
        یه مشکلی پیش اومد
      </h1>
      <p className="text-muted-foreground max-w-md text-center leading-8">
        {stale
          ? "نسخه‌ی جدید سایت منتشر شده و این صفحه قدیمی شده. یه بار تازه‌ش کن تا درست بشه."
          : "یه خطای غیرمنتظره اتفاق افتاد. دوباره تلاش کن؛ اگه درست نشد، برگرد خونه."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => {
            // reset() cannot fix a stale deployment — only a fresh page can.
            if (stale) {
              window.location.reload();
            } else {
              reset();
            }
          }}
          className="min-h-11 rounded-xl bg-primary px-6 py-2.5 font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 active:scale-[0.98]"
        >
          تلاش دوباره
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl border border-border px-6 py-2.5 font-semibold transition hover:border-primary/60 hover:text-primary active:scale-[0.98]"
        >
          رفتن به خانه
        </Link>
      </div>
    </main>
  );
}
