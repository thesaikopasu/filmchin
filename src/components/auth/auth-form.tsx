"use client";

import { useBotChallenge } from "@/components/bot/bot-challenge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export default function AuthForm() {
  const router = useRouter();
  const { requestChallenge } = useBotChallenge();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function requestCode(): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      let res = await fetch("/api/auth/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      let data = await res.json().catch(() => ({}));
      if (res.status === 428 && data.botChallenge) {
        const solved = await requestChallenge(
          "auth_request_code",
          data.botChallenge.mode,
        );
        if (!solved) {
          setError("برای فرستادن کد، بررسی امنیتی رو کامل کن.");
          return false;
        }
        res = await fetch("/api/auth/request-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        data = await res.json().catch(() => ({}));
      }
      if (typeof data.retryAfterSeconds === "number") {
        setCooldown(data.retryAfterSeconds);
      }
      if (!res.ok) {
        setError(data.error ?? "یه مشکلی پیش اومد؛ دوباره امتحان کن.");
        return false;
      }
      setNotice("کد شش‌رقمی به ایمیلت فرستاده شد. اگه پیداش نکردی، پوشه‌ی اسپم رو هم چک کن.");
      return true;
    } catch {
      setError("اتصال برقرار نشد؛ اینترنتت رو چک کن و دوباره امتحان کن.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitEmail(e: FormEvent) {
    e.preventDefault();
    if (await requestCode()) {
      setCode("");
      setStep("code");
    }
  }

  async function resend() {
    if (cooldown > 0 || busy) return;
    setNotice("");
    await requestCode();
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "یه مشکلی پیش اومد؛ دوباره امتحان کن.");
        return;
      }
      // Header and seen list pick up the new session; guest seen films
      // merge into the account on the seen page.
      router.push("/seen");
      router.refresh();
    } catch {
      setError("اتصال برقرار نشد؛ اینترنتت رو چک کن و دوباره امتحان کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <div className="glass rounded-3xl p-6 shadow-2xl shadow-black/40 sm:p-8">
      <h1 className="font-display text-2xl font-bold">ورود به <span className="text-primary">فیلم‌چین</span></h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">
        بدون رمز عبور وارد می‌شی: ایمیلت رو بده، یه کد شش‌رقمی برات می‌فرستیم.
        اگه اولین بارته، حسابت خودکار ساخته می‌شه و لیست دیده‌هات روی همه‌ی
        دستگاه‌هات یکی می‌مونه.
      </p>

      {step === "email" ? (
        <form onSubmit={submitEmail} className="mt-8 space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              ایمیل
            </label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </p>
          )}
          <Button type="submit" className="h-12 w-full shadow-lg shadow-primary/20" disabled={busy}>
            {busy ? "یه لحظه…" : "فرستادن کد ورود"}
          </Button>
        </form>
      ) : (
        <form onSubmit={submitCode} className="mt-8 space-y-4">
          <div className="space-y-2">
            <label htmlFor="code" className="text-sm font-medium">
              کد ورود
            </label>
            <Input
              id="code"
              type="text"
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) =>
                setCode(toEnglishDigits(e.target.value).replace(/\D/g, "").slice(0, 6))
              }
              placeholder="------"
              className="h-14 text-center text-xl tracking-[0.5em]"
            />
            <p className="text-xs text-muted-foreground">
              کد تا ۱۰ دقیقه معتبره و به <span dir="ltr">{email}</span> فرستاده شد.
            </p>
          </div>
          {notice && (
            <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </p>
          )}
          <Button type="submit" className="h-12 w-full shadow-lg shadow-primary/20" disabled={busy || code.length !== 6}>
            {busy ? "یه لحظه…" : "ورود"}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={resend}
              disabled={busy || cooldown > 0}
              className="text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
            >
              {cooldown > 0 ? `ارسال دوباره‌ی کد (${cooldown} ثانیه)` : "ارسال دوباره‌ی کد"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setError("");
                setNotice("");
              }}
              className="text-muted-foreground hover:underline"
            >
              تغییر ایمیل
            </button>
          </div>
        </form>
      )}

      <p className="mt-6 text-sm text-muted-foreground">
        بدون حساب هم می‌تونی فیلم بچینی؛ فقط لیست دیده‌هات روی همین مرورگر می‌مونه.
      </p>
      </div>
    </main>
  );
}
