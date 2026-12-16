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

export const notificationService = {
  async send(
    channel: NotificationChannel,
    recipient: string,
    template: string,
    payload: Record<string, string | number>
  ) {
    const renderer = TEMPLATES[template];
    const message = renderer ? renderer(payload) : JSON.stringify(payload);
    const hasLiveWhatsApp = Boolean(process.env.WHATSAPP_API_TOKEN);

    const status = hasLiveWhatsApp && channel === 'whatsapp' ? 'queued_live' : 'sent_mock';
    if (!hasLiveWhatsApp) {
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
