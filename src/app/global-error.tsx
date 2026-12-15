"use client";

import { useEffect, useState } from "react";
import {
  isStaleDeploymentError,
  reloadOnceForStaleDeployment,
  willReloadForStaleDeployment,
} from "@/lib/stale-deployment";

export const dynamic = "force-dynamic";

// Last-resort boundary: replaces the root layout, so no Tailwind/theme here —
// inline styles matching the dark green theme. Persian, like the rest of the
// site. Stale-deployment errors (old tab after a redeploy) auto-reload once.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const stale = isStaleDeploymentError(error);
  const [reloading] = useState(
    () => stale && willReloadForStaleDeployment(),
  );

  useEffect(() => {
    if (reloading) {
      reloadOnceForStaleDeployment();
    }
  }, [reloading]);

  const buttonBase: React.CSSProperties = {
    minHeight: 44,
    padding: "0.625rem 1.5rem",
    borderRadius: "0.75rem",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "1rem",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
  };

  return (
    <html lang="fa" dir="rtl" className="dark">
      <body
        style={{
          backgroundColor: "#07130e",
          color: "#f5f5f5",
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          margin: 0,
          padding: "2rem",
          boxSizing: "border-box",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: "28rem" }}>
          {reloading ? (
            <p style={{ color: "#a3b8ad", lineHeight: 2 }}>
              نسخه‌ی جدید سایت اومده، دارم صفحه رو تازه می‌کنم…
            </p>
          ) : (
            <>
              <h1
                style={{
                  fontSize: "2rem",
                  marginBottom: "1rem",
                  color: "#2fbf71",
                }}
              >
                یه مشکلی پیش اومد
              </h1>
              <p style={{ color: "#a3b8ad", lineHeight: 2, marginBottom: "1.5rem" }}>
                {stale
                  ? "نسخه‌ی جدید سایت منتشر شده و این صفحه قدیمی شده. یه بار تازه‌ش کن تا درست بشه."
                  : "یه خطای غیرمنتظره اتفاق افتاد. دوباره تلاش کن؛ اگه درست نشد، برگرد خونه."}
              </p>
              <div
                style={{
                  display: "flex",
                  gap: "0.75rem",
                  justifyContent: "center",
                  flexWrap: "wrap",
                }}
              >
                <button
                  onClick={() => {
                    if (stale) {
                      window.location.reload();
                    } else {
                      reset();
                    }
                  }}
                  style={{
                    ...buttonBase,
                    backgroundColor: "#2fbf71",
                    color: "#07130e",
                    border: "none",
                  }}
                >
                  تلاش دوباره
                </button>
                <button
                  onClick={() => {
                    window.location.href = "/";
                  }}
                  style={{
                    ...buttonBase,
                    backgroundColor: "transparent",
                    color: "#f5f5f5",
                    border: "1px solid #2a3d33",
                  }}
                >
                  رفتن به خانه
                </button>
              </div>
            </>
          )}
        </div>
      </body>
    </html>
  );
}
