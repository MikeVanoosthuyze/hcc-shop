// Sends e-mail through Resend's HTTP API (https://resend.com, free up to
// 3,000 e-mails a month). Optional: without RESEND_API_KEY and NOTIFY_EMAIL
// nothing is sent, and the admin pages remain the place to look.
//
// Without a verified domain, Resend only delivers to the address the Resend
// account was created with, sent from onboarding@resend.dev. That is enough
// for notifications to HCC. With an own domain, verify it in Resend and set
// EMAIL_FROM to an address on it (e.g. "HCC Shop <shop@hcc.be>").

export type Email = {
  to: string[]
  subject: string
  text: string
  html: string
  /** Resend sends at most once per key within 24 hours */
  idempotencyKey?: string
}

/** NOTIFY_EMAIL: who at HCC gets the notifications, comma-separated */
export function adminRecipients(): string[] {
  return (process.env.NOTIFY_EMAIL ?? '')
    .split(',')
    .map(address => address.trim())
    .filter(Boolean)
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY) && adminRecipients().length > 0
}

export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY is not set')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(email.idempotencyKey ? { 'Idempotency-Key': email.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'HCC Shop <onboarding@resend.dev>',
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300)
    throw new Error(`Resend refused the e-mail (${response.status}): ${detail}`)
  }
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
