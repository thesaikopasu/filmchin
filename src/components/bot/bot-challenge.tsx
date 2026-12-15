"use client";

import { cn } from "@/lib/utils";
import { Check, Clapperboard, Loader2, ShieldCheck, X } from "lucide-react";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type BotChallengeAction =
  | "auth_request_code"
  | "seen_write"
  | "seen_search"
  | "seen_import"
  | "pick"
  | "similar"
  | "search";

export type BotChallengeMode = "invisible" | "checkbox" | "block";

interface ChallengeData {
  required: boolean;
  blocked?: boolean;
  token?: string;
  mode?: "invisible" | "checkbox";
  difficulty?: number;
  fallbackQuestion?: string;
  retryAfterSeconds?: number;
}

function deviceSignals() {
  return {
    webdriver: Boolean(navigator.webdriver),
    languages: navigator.languages?.length || 0,
    screenWidth: window.screen?.width || 0,
    screenHeight: window.screen?.height || 0,
    touchPoints: navigator.maxTouchPoints || 0,
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    platform: navigator.platform || "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
  };
}

export function BotChallengeWidget({
  action,
  initialMode = "checkbox",
  onSolved,
  onCancel,
}: {
  action: BotChallengeAction;
  initialMode?: BotChallengeMode;
  onSolved: () => void;
  onCancel?: () => void;
}) {
  const [challenge, setChallenge] = useState<ChallengeData | null>(null);
  const [status, setStatus] = useState<
    "loading" | "idle" | "checking" | "solved" | "error" | "blocked"
  >("loading");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [showFallback, setShowFallback] = useState(false);
  const [fallbackAnswer, setFallbackAnswer] = useState("");
  const solvedRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);

  const finish = useCallback(() => {
    if (solvedRef.current) return;
    solvedRef.current = true;
    setStatus("solved");
    window.setTimeout(onSolved, 450);
  }, [onSolved]);

  const verify = useCallback(
    async (body: { solution?: string; fallbackAnswer?: string }) => {
      if (!challenge?.token) return;
      setStatus("checking");
      setError("");
      try {
        const response = await fetch("/api/bot/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: challenge.token,
            ...body,
            signals: deviceSignals(),
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          setStatus("error");
          setError(data.error || "بررسی کامل نشد؛ دوباره تلاش کن.");
          return;
        }
        finish();
      } catch {
        setStatus("error");
        setError("اتصال برقرار نشد؛ دوباره تلاش کن.");
      }
    },
    [challenge, finish],
  );

  const solve = useCallback(() => {
    if (!challenge?.token || !challenge.difficulty || status === "checking") return;
    setStatus("checking");
    setError("");
    setProgress(4);
    workerRef.current?.terminate();
    const worker = new Worker(new URL("./bot-worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    const expectedAttempts = 2 ** challenge.difficulty;
    const timeout = window.setTimeout(() => {
      worker.terminate();
      setStatus("error");
      setError("بررسی خیلی طول کشید؛ دوباره تلاش کن یا از روش جایگزین استفاده کن.");
    }, 45_000);
    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type: "progress" | "solved" | "error";
        attempts?: number;
        solution?: string;
      };
      if (data.type === "progress" && data.attempts) {
        setProgress(Math.min(94, 4 + (data.attempts / expectedAttempts) * 70));
      } else if (data.type === "solved" && data.solution) {
        window.clearTimeout(timeout);
        worker.terminate();
        setProgress(96);
        void verify({ solution: data.solution });
      } else if (data.type === "error") {
        window.clearTimeout(timeout);
        worker.terminate();
        setStatus("error");
        setError("مرورگر نتونست بررسی رو انجام بده؛ از روش جایگزین استفاده کن.");
        setShowFallback(true);
      }
    };
    worker.onerror = () => {
      window.clearTimeout(timeout);
      worker.terminate();
      setStatus("error");
      setError("مرورگر نتونست بررسی رو انجام بده؛ از روش جایگزین استفاده کن.");
      setShowFallback(true);
    };
    worker.postMessage({
      token: challenge.token,
      difficulty: challenge.difficulty,
    });
  }, [challenge, status, verify]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/bot/challenge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, signals: deviceSignals() }),
        });
        const data = (await response.json().catch(() => ({}))) as ChallengeData;
        if (cancelled) return;
        if (!data.required) {
          finish();
          return;
        }
        setChallenge(data);
        if (data.blocked) {
          setStatus("blocked");
          setError(
            "به‌خاطر درخواست‌های غیرعادی، این بخش موقتاً محدود شده. چند دقیقه دیگه دوباره تلاش کن.",
          );
        } else {
          setStatus("idle");
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setError("اتصال برای بررسی امنیتی برقرار نشد؛ دوباره تلاش کن.");
        }
      }
    })();
    return () => {
      cancelled = true;
      workerRef.current?.terminate();
    };
    // The challenge is issued once for this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  useEffect(() => {
    if (
      challenge?.mode === "invisible" &&
      status === "idle" &&
      !solvedRef.current
    ) {
      solve();
    }
  }, [challenge, solve, status]);

  const mode = challenge?.mode || initialMode;
  const checking = status === "loading" || status === "checking";
  const solved = status === "solved";

  return (
    <div
      dir="rtl"
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-card/90 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-5"
    >
      <span
        aria-hidden="true"
        className="poster-glow"
        style={{ inset: "-5rem 20%" }}
      />
      <div className="relative">
        <div className="flex items-start gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={solved}
            aria-label="من ربات نیستم"
            disabled={checking || solved || status === "blocked"}
            onClick={solve}
            className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              solved
                ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                : "border-white/25 bg-white/[0.04] hover:border-primary/70 hover:bg-primary/10",
              checking && "cursor-wait border-purple-400/50",
            )}
          >
            {checking ? (
              <Loader2 className="h-5 w-5 animate-spin text-purple-300" />
            ) : solved ? (
              <Check className="h-5 w-5" strokeWidth={3} />
            ) : null}
          </button>

          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 font-semibold">
              من ربات نیستم
              <Clapperboard className="h-4 w-4 text-purple-300" />
            </p>
            <p aria-live="polite" className="mt-1 text-sm leading-7 text-muted-foreground">
              {status === "loading" && "داریم بررسی امنیتی رو آماده می‌کنیم…"}
              {status === "idle" &&
                (mode === "invisible"
                  ? "یه بررسی کوتاه و خودکار انجام می‌شه."
                  : "برای ادامه، مربع رو تیک بزن.")}
              {status === "checking" && "یه لحظه صبر کن، داریم بررسی می‌کنیم…"}
              {solved && "تمام شد؛ ادامه می‌دیم."}
              {(status === "error" || status === "blocked") && error}
            </p>
          </div>

          {onCancel && !solved && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="بستن بررسی امنیتی"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {checking && (
          <div
            aria-hidden="true"
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full rounded-full bg-gradient-to-l from-primary to-purple-400 transition-[width] duration-300"
              style={{ width: `${Math.max(progress, 8)}%` }}
            />
          </div>
        )}

        {challenge?.fallbackQuestion && status !== "blocked" && !solved && (
          <div className="mt-4 border-t border-white/10 pt-3">
            {!showFallback ? (
              <button
                type="button"
                onClick={() => setShowFallback(true)}
                className="text-sm text-muted-foreground transition-colors hover:text-purple-300"
              >
                نمی‌تونم تیک رو بزنم
              </button>
            ) : (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void verify({ fallbackAnswer });
                }}
              >
                <label htmlFor="bot-fallback-answer" className="text-sm">
                  {challenge.fallbackQuestion}
                </label>
                <input
                  id="bot-fallback-answer"
                  inputMode="numeric"
                  autoComplete="off"
                  value={fallbackAnswer}
                  onChange={(event) => setFallbackAnswer(event.target.value)}
                  className="h-10 w-24 rounded-lg border border-border bg-white/[0.04] px-3 text-center outline-none focus:border-primary/60 focus:ring-2 focus:ring-ring/40"
                />
                <button
                  type="submit"
                  disabled={checking || !fallbackAnswer.trim()}
                  className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  تأیید
                </button>
              </form>
            )}
          </div>
        )}

        <p className="mt-4 flex items-center gap-1.5 text-xs text-white/40">
          <ShieldCheck className="h-3.5 w-3.5 text-primary/70" />
          بررسی امنیتی فیلم‌چین؛ بدون سرویس خارجی و بدون پازل تصویری
        </p>
      </div>
    </div>
  );
}

interface PendingChallenge {
  id: number;
  action: BotChallengeAction;
  mode: BotChallengeMode;
  resolve: (solved: boolean) => void;
}

const BotChallengeContext = createContext<{
  requestChallenge: (
    action: BotChallengeAction,
    mode?: BotChallengeMode,
  ) => Promise<boolean>;
}>({ requestChallenge: async () => false });

export function useBotChallenge() {
  return useContext(BotChallengeContext);
}

export function BotChallengeProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingChallenge | null>(null);
  const pendingRef = useRef<PendingChallenge | null>(null);
  const nextId = useRef(1);

  const requestChallenge = useCallback(
    (action: BotChallengeAction, mode: BotChallengeMode = "checkbox") => {
      if (pendingRef.current) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        const next = { id: nextId.current++, action, mode, resolve };
        pendingRef.current = next;
        setPending(next);
      });
    },
    [],
  );

  const close = useCallback((solved: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(solved);
    window.dispatchEvent(
      new CustomEvent(solved ? "filmchin:bot-solved" : "filmchin:bot-cancelled", {
        detail: { action: current?.action },
      }),
    );
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        action?: BotChallengeAction;
        mode?: BotChallengeMode;
      };
      if (detail?.action) {
        void requestChallenge(detail.action, detail.mode || "checkbox");
      }
    };
    window.addEventListener("filmchin:bot-challenge", handler);
    return () => window.removeEventListener("filmchin:bot-challenge", handler);
  }, [requestChallenge]);

  return (
    <BotChallengeContext.Provider value={{ requestChallenge }}>
      {children}
      {pending && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="بررسی امنیتی فیلم‌چین"
        >
          <div className="w-full max-w-md animate-slide-up">
            <BotChallengeWidget
              key={pending.id}
              action={pending.action}
              initialMode={pending.mode}
              onSolved={() => close(true)}
              onCancel={() => close(false)}
            />
          </div>
        </div>
      )}
    </BotChallengeContext.Provider>
  );
}

export function BotChallengeGate({
  action,
  mode = "checkbox",
}: {
  action: BotChallengeAction;
  mode?: BotChallengeMode;
}) {
  return (
    <div className="mx-auto w-full max-w-md">
      <BotChallengeWidget
        action={action}
        initialMode={mode}
        onSolved={() => window.location.reload()}
      />
    </div>
  );
}
