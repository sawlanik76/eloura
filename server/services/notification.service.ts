import { prisma } from '../db/prisma.ts';

export type NotificationChannel = 'whatsapp' | 'email' | 'sms';

const TEMPLATES: Record<string, (data: Record<string, string | number>) => string> = {
  otp_login: (d) =>
    `Eloura: Your one-time verification code is ${d.code}. Valid for 10 minutes. Do not share with anyone.`,
  order_placed: (d) =>
    `Namaste ${d.name}! Your Eloura order ${d.orderNumber} (₹${d.total}) is placed. Track anytime at ${d.trackUrl}.`,
  order_confirmed: (d) =>
    `Order ${d.orderNumber} is confirmed. Our artisans at Eloura are preparing your handmade wool garments.`,
  order_packed: (d) =>
    `Order ${d.orderNumber} has been packed in plastic-free breathable cotton wrap and awaits pickup.`,
  order_shipped: (d) =>
    `Order ${d.orderNumber} shipped via ${d.courier} (AWB: ${d.trackingNumber}). Estimated delivery: ${d.eta}.`,
  order_out_for_delivery: (d) =>
    `Order ${d.orderNumber} is out for delivery today! Please keep phone ${d.phone} reachable.`,
  order_delivered: (d) =>
    `Delivered! Thank you for choosing Eloura — Made by Mother, ${d.name}. You earned ${d.points} loyalty points on ${d.orderNumber}.`,
  abandoned_cart: (d) =>
    `Warmth awaits! You left ${d.itemCount} handmade piece(s) in your Eloura bag. Complete checkout with WARM15.`,
};

function renderEmailSubject(template: string, payload: Record<string, string | number>): string {
  if (template === 'otp_login') return `Your Eloura Verification Code: ${payload.code}`;
  if (template === 'order_placed') return `Order Confirmed — ${payload.orderNumber} | Eloura`;
  if (template === 'order_shipped') return `Your Eloura Order ${payload.orderNumber} Has Shipped`;
  if (template === 'order_delivered') return `Delivered: Eloura Order ${payload.orderNumber}`;
  return `Update from Eloura — Made by Mother`;
}

function renderEmailHtml(template: string, message: string, payload: Record<string, string | number>): string {
  const codeBlock =
    template === 'otp_login' && payload.code
      ? `<div style="margin:24px 0;padding:18px;background:#f6efe6;border:1px solid #e6dccf;border-radius:10px;text-align:center;">
           <div style="font-size:12px;color:#7b6a6c;text-transform:uppercase;letter-spacing:1px;">One-Time Verification Code</div>
           <div style="font-size:32px;font-weight:700;letter-spacing:6px;color:#7a1f2e;margin-top:6px;font-family:monospace;">${payload.code}</div>
         </div>`
      : '';

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fffdfa;font-family:system-ui,-apple-system,sans-serif;color:#2a1a1d;">
    <div style="max-width:520px;margin:0 auto;border:1px solid #e6dccf;border-radius:14px;overflow:hidden;background:#ffffff;">
      <div style="background:#7a1f2e;color:#fbeee6;padding:20px 24px;">
        <div style="font-size:22px;font-weight:700;font-family:Georgia,serif;">Eloura</div>
        <div style="font-size:12px;opacity:0.85;margin-top:2px;">Made by Mother · Handmade Sweaters &amp; Learning Academy</div>
      </div>
      <div style="padding:24px;line-height:1.6;font-size:15px;">
        <p style="margin:0 0 12px;">${message}</p>
        ${codeBlock}
        <p style="margin:18px 0 0;font-size:12px;color:#7b6a6c;">
          15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, UP 282010
        </p>
      </div>
    </div>
  </body>
</html>`;
}

export const notificationService = {
  async send(
    channel: NotificationChannel,
    recipient: string,
    template: string,
    payload: Record<string, string | number>
  ) {
    const renderer = TEMPLATES[template];
    const message = renderer ? renderer(payload) : JSON.stringify(payload);
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const resendFrom = (process.env.RESEND_FROM_EMAIL || 'Eloura <onboarding@resend.dev>').trim();
    const hasLiveWhatsApp = Boolean(process.env.WHATSAPP_API_TOKEN);

    let status = 'sent_mock';

    if (channel === 'email' && resendKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [recipient],
            subject: renderEmailSubject(template, payload),
            text: message,
            html: renderEmailHtml(template, message, payload),
          }),
        });
        if (res.ok) {
          status = 'sent_resend';
        } else {
          const errText = await res.text();
          console.error('[Notification:RESEND_ERROR]', res.status, errText);
          status = 'failed_resend';
        }
      } catch (err) {
        console.error('[Notification:RESEND_EXCEPTION]', err);
        status = 'failed_resend';
      }
    } else if (hasLiveWhatsApp && channel === 'whatsapp') {
      status = 'queued_live';
    } else {
      console.log(`[Notification:${channel.toUpperCase()}] -> ${recipient} | ${template} | ${message}`);
    }

    await prisma.notificationLog.create({
      data: {
        channel,
        recipient,
        template,
        payloadJson: JSON.stringify({ ...payload, message }),
        status,
      },
    });
  },
};
