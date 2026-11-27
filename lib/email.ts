/** Sign-in emails. Uses Resend when RESEND_API_KEY is set; in development the link is printed to the console. */
export async function sendMagicLinkEmail(email: string, url: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (RESEND_API_KEY)");
    console.log(`\n┌─ KivoEdit sign-in link for ${email}\n│  ${url}\n└─ (set RESEND_API_KEY to send real emails)\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "KivoEdit <login@example.com>",
      to: [email],
      subject: "Your KivoEdit sign-in link",
      text: `Sign in to KivoEdit:\n\n${url}\n\nThis link expires in 10 minutes. If you didn't ask for it, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
        <h2 style="margin:0 0 12px">Sign in to KivoEdit</h2>
        <p style="color:#555">Click the button to sign in. The link expires in 10 minutes.</p>
        <p><a href="${url}" style="display:inline-block;background:#0075FD;color:#ffffff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Sign in</a></p>
        <p style="color:#999;font-size:13px">If you didn't ask for this, you can ignore this email.</p></div>`,
    }),
  });
  if (!res.ok) throw new Error(`Email failed (${res.status}): ${await res.text()}`);
}
