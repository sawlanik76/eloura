export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder?: number;
  productCount: number;
}

export interface ColorFacet {
  name: string;
  hex: string;
  count: number;
}

export interface CatalogFacets {
  colors: ColorFacet[];
  sizes: { name: string; count: number }[];
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  priceInr: number;
  stock: number;
  lowStockThreshold: number;
  images?: string[];
  isActive: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  authorCity: string;
  rating: number;
  title: string;
  body: string;
  imageUrl?: string | null;
  verifiedPurchase: boolean;
  status: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  woolType: string;
  careInstructions: string;
  artisanRegion: string;
  categoryId: string;
  category?: { id: string; name: string; slug: string };
  basePriceInr: number;
  compareAtPriceInr?: number | null;
  gstRatePercent: number;
  weightGrams: number;
  isBestSeller: boolean;
  isFeatured: boolean;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  images: string[];
  tags?: string[];
  variants: ProductVariant[];
  reviews?: ProductReview[];
  totalStock?: number;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  subtitle: string;
  image: string;
  size: string;
  colorName: string;
  colorHex: string;
  sku: string;
  unitPriceInr: number;
  gstRatePercent: number;
  quantity: number;
  lineTotalInr: number;
  stock: number;
  onlyNLeft: number | null;
}

export interface CartSummary {
  id: string;
  items: CartItem[];
  itemCount: number;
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
  availableLoyaltyPoints: number;
  maxRedeemablePoints: number;
}

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  locality?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'customer' | 'staff' | 'owner';
  rbacRoleId?: string | null;
  rbacRoleName?: string | null;
  rbacRoleSlug?: string | null;
  isSuperAdmin?: boolean;
  staffMemberId?: string | null;
  effectivePermissions?: string[];
  isActive?: boolean;
  mfaEnabled?: boolean;
  lastLoginAt?: string | null;
  loyaltyPoints: number;
  segment: string;
  emailPrefsOrderUpdates?: boolean;
  emailPrefsPromotions?: boolean;
  whatsappPrefsOrderUpdates?: boolean;
  whatsappPrefsPromotions?: boolean;
  addresses?: Address[];
  loyaltyTransactions?: {
    id: string;
    pointsDelta: number;
    reason: string;
    createdAt: string;
  }[];
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  unitPriceInr: number;
  gstRatePercent: number;
  quantity: number;
  lineTotalInr: number;
}

export interface OrderStatusHistory {
  id: string;
  status: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  subtotalInr: number;
  discountInr: number;
  couponCode?: string | null;
  loyaltyRedeemedPoints: number;
  loyaltyDiscountInr: number;
  gstInr: number;
  shippingInr: number;
  grandTotalInr: number;
  shippingName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2?: string | null;
  shippingLocality?: string | null;
  shippingLandmark?: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  trackingNumber?: string | null;
  courierPartner?: string | null;
  estimatedDelivery?: string | null;
  createdAt: string;
  items: OrderItem[];
  history: OrderStatusHistory[];
}

export interface PostalLocalityOption {
  name: string;
  branchType: string;
  deliveryStatus: string;
  block: string | null;
  division: string | null;
}

export interface PostalLookupResult {
  pincode: string;
  valid: boolean;
  found: boolean;
  apiUnavailable?: boolean;
  state: string | null;
  city: string | null;
  district: string | null;
  localities: PostalLocalityOption[];
  suggestedStates: string[];
  message: string;
  source: 'india_post' | 'cache' | 'fallback';
}

export interface CourierServiceabilityResult {
  pincode: string;
  serviceable: boolean;
  codAvailable: boolean;
  zone: string;
  courierPartner: string;
  estimatedDays: string | null;
  shippingRateInr: number;
  message: string;
  provider: string;
}

export interface BannerOffer {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  badgeText?: string | null;
  ctaText: string;
  couponCode?: string | null;
  discountText?: string | null;
  endsAt?: string | null;
  isActive: boolean;
}

export interface ActiveOffersResponse {
  winterBar: BannerOffer | null;
  welcomeOffer: BannerOffer | null;
  exitIntent: BannerOffer | null;
  abandonedCartBar: {
    itemCount: number;
    message: string;
    couponCode: string;
  } | null;
  whatsappStylist: {
    phone: string;
    prefillText: string;
  };
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string;
  authorName: string;
  category: string;
  readMinutes: number;
  publishedAt: string;
}
