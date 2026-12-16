export const FREE_SHIPPING_THRESHOLD_INR = 1999;
export const STANDARD_SHIPPING_INR = 149;
export const LOYALTY_EARN_DIVISOR = 50; // Earn 1 point per ₹50 spent
export const LOYALTY_POINT_VALUE_INR = 1; // 1 point = ₹1 discount
export const MAX_LOYALTY_REDEEM_PERCENT = 20; // Max 20% of subtotal

export interface PricedLineInput {
  unitPriceInr: number;
  gstRatePercent: number;
  quantity: number;
}

export interface CouponInput {
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
}

export interface ServerQuoteSummary {
  subtotalInr: number;
  discountInr: number;
  couponCode: string | null;
  couponDescription: string | null;
  loyaltyRedeemedPoints: number;
  loyaltyDiscountInr: number;
  gstInr: number;
  shippingInr: number;
  freeShippingThresholdInr: number;
  freeShippingRemainingInr: number;
  freeShippingProgressPercent: number;
  grandTotalInr: number;
}

export function computeServerPricing(
  lines: PricedLineInput[],
  coupon: CouponInput | null,
  requestedLoyaltyPoints = 0,
  userAvailablePoints = 0,
  shippingOverrideInr?: number
): ServerQuoteSummary {
  const subtotalInr = lines.reduce((sum, l) => sum + l.unitPriceInr * l.quantity, 0);

  let discountInr = 0;
  let appliedCouponCode: string | null = null;
  let appliedCouponDesc: string | null = null;

  if (coupon && subtotalInr >= coupon.minOrderInr) {
    appliedCouponCode = coupon.code;
    appliedCouponDesc = coupon.description;
    if (coupon.discountType === 'percent') {
      discountInr = Math.round((subtotalInr * coupon.discountValue) / 100);
      if (coupon.maxDiscountInr && discountInr > coupon.maxDiscountInr) {
        discountInr = coupon.maxDiscountInr;
      }
    } else {
      discountInr = Math.min(coupon.discountValue, subtotalInr);
    }
  }

  const afterCoupon = Math.max(0, subtotalInr - discountInr);
  const maxPointsByOrder = Math.floor((afterCoupon * MAX_LOYALTY_REDEEM_PERCENT) / 100);
  const safePoints = Math.max(0, Math.min(requestedLoyaltyPoints, userAvailablePoints, maxPointsByOrder));
  const loyaltyDiscountInr = safePoints * LOYALTY_POINT_VALUE_INR;

  const taxableBaseRatio = subtotalInr > 0 ? Math.max(0, subtotalInr - discountInr - loyaltyDiscountInr) / subtotalInr : 0;
  const gstInr = lines.reduce((sum, line) => {
    const lineGross = line.unitPriceInr * line.quantity;
    const lineTaxable = lineGross * taxableBaseRatio;
    return sum + Math.round((lineTaxable * line.gstRatePercent) / 100);
  }, 0);

  const netMerchandise = Math.max(0, subtotalInr - discountInr - loyaltyDiscountInr);
  const baseShipping =
    subtotalInr === 0
      ? 0
      : netMerchandise >= FREE_SHIPPING_THRESHOLD_INR
        ? 0
        : shippingOverrideInr ?? STANDARD_SHIPPING_INR;

  const freeShippingRemainingInr = Math.max(0, FREE_SHIPPING_THRESHOLD_INR - netMerchandise);
  const freeShippingProgressPercent =
    subtotalInr === 0
      ? 0
      : Math.min(100, Math.round((netMerchandise / FREE_SHIPPING_THRESHOLD_INR) * 100));

  const grandTotalInr = Math.max(0, netMerchandise + gstInr + baseShipping);

  return {
    subtotalInr,
    discountInr,
    couponCode: appliedCouponCode,
    couponDescription: appliedCouponDesc,
    loyaltyRedeemedPoints: safePoints,
    loyaltyDiscountInr,
    gstInr,
    shippingInr: baseShipping,
    freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD_INR,
    freeShippingRemainingInr,
    freeShippingProgressPercent,
    grandTotalInr,
  };
}
