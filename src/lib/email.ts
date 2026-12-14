/**
 * Sending the email login code.
 *
 * Production uses the Resend HTTP API (RESEND_API_KEY, optional EMAIL_FROM).
 * Without a key in local development the code is printed to the server
 * console only — never returned to the browser. In production without a
 * key this throws, so login fails loudly instead of pretending a code
 * was sent.
 */

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("RESEND_API_KEY is not set");
    this.name = "EmailNotConfiguredError";
  }
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== "production";
}

export async function sendLoginCode(email: string, code: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new EmailNotConfiguredError();
    }
    console.log(
      `[filmchin dev] login code for ${email}: ${code} (dev mode only, no email sent)`,
    );
    return;
  }

  const from = process.env.EMAIL_FROM || "Filmchin <login@buildlog.cv>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `کد ورود فیلم‌چین: ${code}`,
      text: `کد ورود تو به فیلم‌چین: ${code}\n\nاین کد تا ۱۰ دقیقه معتبره. اگه تو درخواستش نکردی، نادیده‌ش بگیر.`,
      html: `<div dir="rtl" style="font-family: sans-serif; text-align: right;">
  <p>کد ورود تو به فیلم‌چین:</p>
  <p dir="ltr" style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${code}</p>
  <p>این کد تا ۱۰ دقیقه معتبره. اگه تو درخواستش نکردی، نادیده‌ش بگیر.</p>
</div>`,
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend failed (${response.status}): ${detail.slice(0, 200)}`);
  }
}
