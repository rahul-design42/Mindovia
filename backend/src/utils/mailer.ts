import ApiError from './ApiError';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

/**
 * Sends mail through Brevo's HTTPS API. SMTP is not used because Render's free
 * plan blocks SMTP ports. Only when NODE_ENV is explicitly "development" and no
 * key is set does the message go to the server log instead.
 */
export const sendMail = async (to: string, subject: string, text: string) => {
  const key = process.env.BREVO_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[mail not sent: BREVO_API_KEY or MAIL_FROM is missing]\nTo: ${to}\n${subject}\n${text}`);
      return;
    }
    console.error('Email is not set up: BREVO_API_KEY or MAIL_FROM is missing');
    throw new ApiError(503, 'We cannot send email right now. Please try again later.');
  }
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        sender: { name: 'Mindoviaa', email: from },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: `<div style="font-family:sans-serif;font-size:16px;line-height:1.5">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`
      })
    });
    if (!res.ok) throw new Error(`Brevo replied ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (error: any) {
    console.error('Email failed:', error.message);
    throw new ApiError(503, 'We could not send the email. Please try again in a few minutes.');
  }
};
