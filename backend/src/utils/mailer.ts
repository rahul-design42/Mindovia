import ApiError from './ApiError';

const escapeHtml = (s: string) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

export const LOGO_URL = 'https://res.cloudinary.com/dv5esaga2/image/upload/v1798035239/mindoviaa/brand/logo.png';

export type EmailOptions = {
  eyebrow: string;
  eyebrowBg: string;
  heading: string;
  intro: string;
  /** Highlighted 6-digit OTP rendered as individual neo-brutalist digit tiles. */
  code?: string;
  codeBg?: string;
  /** Highlighted callout box (for status, reason, institution flow, etc.). */
  calloutLabel?: string;
  calloutText?: string;
  calloutBg?: string;
  /** Optional numbered next-step list inside the email card. */
  steps?: string[];
  note?: string;
  footer?: string;
};

/** Renders a vibrant, alive, email-client-safe Mindoviaa HTML email with the real brand logo. */
export const renderEmail = (opts: EmailOptions): string => {
  const headerBg = opts.eyebrowBg || '#FFD93D';

  const digitTiles = opts.code
    ? `<tr>
        <td align="center" style="padding:20px 0 8px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
            <tr>
              ${opts.code
                .split('')
                .map(
                  (d) => `<td style="padding:0 4px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" valign="middle" width="44" height="54" style="background:${opts.codeBg ?? '#FFF4B8'};border:2.5px solid #1A1A1A;border-radius:12px;box-shadow:0 3px 0 #1A1A1A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:26px;font-weight:900;color:#1A1A1A;line-height:54px;">
                          ${escapeHtml(d)}
                        </td>
                      </tr>
                    </table>
                  </td>`,
                )
                .join('')}
            </tr>
          </table>
          <div style="padding-top:12px;font-size:12px;font-weight:700;color:#6E6A61;letter-spacing:0.4px;">
            Valid for 10 minutes
          </div>
        </td>
      </tr>`
    : '';

  const calloutBlock = opts.calloutText
    ? `<tr>
        <td style="padding:16px 0 4px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${opts.calloutBg ?? '#F7F4EC'};border:2.5px solid #1A1A1A;border-radius:14px;box-shadow:0 3px 0 #1A1A1A;">
            <tr>
              <td style="padding:15px 18px;">
                ${
                  opts.calloutLabel
                    ? `<div style="font-size:10px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#4B4842;margin-bottom:5px;">${escapeHtml(opts.calloutLabel)}</div>`
                    : ''
                }
                <div style="font-size:16px;font-weight:800;line-height:1.4;color:#1A1A1A;">
                  ${escapeHtml(opts.calloutText).replace(/\n/g, '<br>')}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : '';

  const stepsBlock =
    opts.steps && opts.steps.length
      ? `<tr>
          <td style="padding:18px 0 2px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              ${opts.steps
                .map(
                  (step, i) => `<tr>
                    <td style="padding:0 0 ${i < opts.steps!.length - 1 ? 10 : 0}px 0;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FAF8F3;border:1.5px solid #E5E0D5;border-radius:12px;">
                        <tr>
                          <td width="34" align="center" valign="middle" style="padding:10px 0 10px 10px;">
                            <div style="width:24px;height:24px;line-height:24px;text-align:center;border-radius:999px;background:${headerBg};border:1.5px solid #1A1A1A;font-size:12px;font-weight:900;color:#1A1A1A;">
                              ${i + 1}
                            </div>
                          </td>
                          <td style="padding:10px 12px 10px 6px;font-size:14px;font-weight:700;color:#1A1A1A;line-height:1.35;">
                            ${escapeHtml(step)}
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>`,
                )
                .join('')}
            </table>
          </td>
        </tr>`
      : '';

  const noteBlock = opts.note
    ? `<tr>
        <td style="padding:18px 0 0 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1.5px solid #ECE7DC;">
            <tr>
              <td style="padding:14px 0 0 0;font-size:12.5px;font-weight:600;line-height:1.55;color:#6E6A61;">
                ${escapeHtml(opts.note).replace(/\n/g, '<br>')}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F3EFE4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1A1A1A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3EFE4;padding:30px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:490px;background:#FFFFFF;border:3px solid #1A1A1A;border-radius:24px;overflow:hidden;box-shadow:6px 6px 0 #1A1A1A;">

          <!-- Colored Hero Header with Real Mindoviaa Logo -->
          <tr>
            <td style="background:${headerBg};padding:22px 24px 20px 24px;border-bottom:3px solid #1A1A1A;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="width:42px;height:42px;border-radius:12px;border:2.5px solid #1A1A1A;background:#FFFFFF;overflow:hidden;line-height:0;">
                          <img src="${LOGO_URL}" width="42" height="42" alt="Mindoviaa" style="display:block;border:0;border-radius:9px;" />
                        </td>
                        <td valign="middle" style="padding-left:12px;">
                          <div style="font-size:20px;font-weight:900;letter-spacing:-0.4px;color:#1A1A1A;line-height:1.1;">
                            Mindoviaa
                          </div>
                          <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#1A1A1A;opacity:0.78;padding-top:2px;">
                            ${escapeHtml(opts.eyebrow)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;background:#FFFFFF;border:2px solid #1A1A1A;border-radius:999px;padding:4px 11px;font-size:10px;font-weight:900;letter-spacing:0.8px;text-transform:uppercase;color:#1A1A1A;">
                      ${escapeHtml(opts.eyebrow)}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding:18px 0 0 0;font-size:26px;font-weight:900;line-height:1.18;letter-spacing:-0.4px;color:#1A1A1A;">
                    ${escapeHtml(opts.heading)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Card Body -->
          <tr>
            <td style="padding:24px 24px 22px 24px;background:#FFFFFF;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:15.5px;font-weight:500;line-height:1.6;color:#2E2C28;">
                    ${escapeHtml(opts.intro).replace(/\n/g, '<br>')}
                  </td>
                </tr>
                ${digitTiles}
                ${calloutBlock}
                ${stepsBlock}
                ${noteBlock}
              </table>
            </td>
          </tr>

          <!-- Branded Footer Strip -->
          <tr>
            <td align="center" style="background:#FAF8F3;border-top:2px solid #ECE7DC;padding:14px 20px;font-size:11.5px;font-weight:700;color:#767268;line-height:1.45;">
              ${escapeHtml(opts.footer ?? 'Mindoviaa · Learn, teach, and manage together.')}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

/**
 * Sends mail through Brevo's HTTPS API. SMTP is not used because Render's free
 * plan blocks SMTP ports. Only when NODE_ENV is explicitly "development" and no
 * key is set does the message go to the server log instead.
 */
export const sendMail = async (to: string, subject: string, text: string, html?: string) => {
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
  const htmlContent =
    html ??
    renderEmail({
      eyebrow: 'Mindoviaa',
      eyebrowBg: '#FFD93D',
      heading: subject,
      intro: text
    });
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
        htmlContent
      })
    });
    if (!res.ok) throw new Error(`Brevo replied ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (error: any) {
    console.error('Email failed:', error.message);
    throw new ApiError(503, 'We could not send the email. Please try again in a few minutes.');
  }
};
