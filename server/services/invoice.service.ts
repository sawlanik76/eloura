import PDFDocument from 'pdfkit';
import type { Order, OrderItem } from '@prisma/client';

export function buildGstInvoicePdf(order: Order & { items: OrderItem[] }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fillColor('#7B1E2B').fontSize(20).text('ELOURA', { continued: false });
    doc.fillColor('#564242').fontSize(10).text('Made by Mother · Handmade Sweaters & Learning Academy for Hand Knitting');
    doc.text('GSTIN: 09AABCE4821K1Z9 · 15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, UP 282010');
    doc.moveDown(1);

    doc.fillColor('#2B2B2B').fontSize(14).text('TAX INVOICE', { align: 'right' });
    doc.fontSize(10).text(`Invoice No: INV-${order.orderNumber}`, { align: 'right' });
    doc.text(`Order No: ${order.orderNumber}`, { align: 'right' });
    doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`, { align: 'right' });
    doc.text(`Payment: ${order.paymentMethod} (${order.paymentStatus})`, { align: 'right' });
    doc.moveDown(1);

    // Shipping details
    doc.fillColor('#7B1E2B').fontSize(11).text('Billed & Shipped To:');
    doc.fillColor('#2B2B2B').fontSize(10).text(order.shippingName);
    doc.text(order.shippingLine1);
    const areaLine =
      [order.shippingLocality, order.shippingLandmark].filter(Boolean).join(', ') ||
      order.shippingLine2;
    if (areaLine) doc.text(areaLine);
    doc.text(`${order.shippingCity}, ${order.shippingState} - ${order.shippingPincode}`);
    doc.text(`Phone: ${order.shippingPhone}`);
    doc.moveDown(1.2);

    // Table header
    const tableTop = doc.y;
    doc.rect(48, tableTop, 499, 24).fill('#E8DCC8');
    doc.fillColor('#2B2B2B').fontSize(9);
    doc.text('Item & Variant', 56, tableTop + 7, { width: 220 });
    doc.text('Qty', 285, tableTop + 7, { width: 40, align: 'right' });
    doc.text('Unit (INR)', 335, tableTop + 7, { width: 65, align: 'right' });
    doc.text('GST %', 410, tableTop + 7, { width: 45, align: 'right' });
    doc.text('Amount (INR)', 462, tableTop + 7, { width: 78, align: 'right' });

    let y = tableTop + 32;
    for (const item of order.items) {
      doc.fillColor('#2B2B2B').fontSize(9.5);
      doc.text(`${item.productName} (${item.variantLabel})`, 56, y, { width: 220 });
      doc.text(String(item.quantity), 285, y, { width: 40, align: 'right' });
      doc.text(`Rs. ${item.unitPriceInr.toLocaleString('en-IN')}`, 335, y, { width: 65, align: 'right' });
      doc.text(`${item.gstRatePercent}%`, 410, y, { width: 45, align: 'right' });
      doc.text(`Rs. ${item.lineTotalInr.toLocaleString('en-IN')}`, 462, y, { width: 78, align: 'right' });
      y += 24;
    }

    doc.moveTo(48, y + 6).lineTo(547, y + 6).stroke('#E2D7C5');
    y += 18;

    const addSummaryRow = (label: string, value: string, bold = false) => {
      doc.fontSize(bold ? 11 : 10).fillColor(bold ? '#7B1E2B' : '#2B2B2B');
      doc.text(label, 330, y, { width: 120, align: 'right' });
      doc.text(value, 460, y, { width: 80, align: 'right' });
      y += 18;
    };

    addSummaryRow('Subtotal:', `Rs. ${order.subtotalInr.toLocaleString('en-IN')}`);
    if (order.discountInr > 0) {
      addSummaryRow(`Coupon (${order.couponCode || 'Promo'}):`, `-Rs. ${order.discountInr.toLocaleString('en-IN')}`);
    }
    if (order.loyaltyDiscountInr > 0) {
      addSummaryRow('Loyalty Points:', `-Rs. ${order.loyaltyDiscountInr.toLocaleString('en-IN')}`);
    }
    addSummaryRow('CGST + SGST:', `Rs. ${order.gstInr.toLocaleString('en-IN')}`);
    addSummaryRow('Shipping:', order.shippingInr === 0 ? 'FREE' : `Rs. ${order.shippingInr.toLocaleString('en-IN')}`);
    addSummaryRow('Grand Total:', `Rs. ${order.grandTotalInr.toLocaleString('en-IN')}`, true);

    doc.moveDown(2);
    doc.fillColor('#564242').fontSize(9).text('Thank you for supporting hand-knitted Indian wool artisans. 14-day easy exchange available on unworn garments.', 48, y + 24);
    doc.end();
  });
}
