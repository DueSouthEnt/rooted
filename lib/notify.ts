/** Tell the owner about a new sign-up. Sign-up still succeeds when mail is not configured or the send fails. */
export async function notifyNewSignup(email: string, sections: string[]): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_EMAIL;
  if (!key || !to) {
    if (!key) console.warn("notifyNewSignup: RESEND_API_KEY is not set, so the new-grower email was not sent.");
    if (!to) console.warn("notifyNewSignup: ADMIN_EMAIL is not set, so the new-grower email was not sent.");
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Seed to Harvest <onboarding@resend.dev>",
        to: [to],
        subject: `New grower waiting: ${email}`,
        text: `${email} signed up for ${sections.join(" and ") || "a garden"} and is waiting for approval.`,
      }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(`notifyNewSignup: Resend returned ${response.status} for ${email}. ${redact(body, key)}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`notifyNewSignup: the send failed for ${email}. ${redact(message, key)}`);
  }
}

function redact(text: string, key: string): string {
  return text.split(key).join("[redacted]");
}
