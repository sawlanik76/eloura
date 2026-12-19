import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import type { Product, ProductVariant } from '../types/api';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, toggleWishlist, wishlistIds, user, notify } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Pincode check
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<{ serviceable: boolean; message: string; estimatedDays: string | null } | null>(null);

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewCity, setReviewCity] = useState('');
  const [reviewImage, setReviewImage] = useState<File | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async (productSlug: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<{ product: Product }>(`/products/${productSlug}`);
      setProduct(res.product);
      setActiveImage(0);
      const firstAvail = res.product.variants.find((v) => v.stock > 0) || res.product.variants[0] || null;
      setSelectedVariant(firstAvail);
      const rel = await apiRequest<{ products: Product[] }>(`/products/${res.product.id}/related`);
      setRelated(rel.products);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) void loadProduct(slug);
  }, [slug]);

  const jsonLd = useMemo(() => {
    if (!product) return null;
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: product.images,
      description: product.description,
      brand: { '@type': 'Brand', name: 'Eloura' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: selectedVariant?.priceInr ?? product.basePriceInr,
        availability: (selectedVariant?.stock ?? 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.ratingAvg,
        reviewCount: Math.max(1, product.ratingCount),
      },
    });
  }, [product, selectedVariant]);

  const checkPincode = async (e: FormEvent) => {
    e.preventDefault();
    if (!pincode.trim()) return;
    try {
      const res = await apiRequest<{ serviceable: boolean; message: string; estimatedDays: string | null }>(
        `/shipping/pincode/${encodeURIComponent(pincode.trim())}`
      );
      setPincodeResult(res);
    } catch {
      setPincodeResult({ serviceable: false, message: 'Unable to check pincode.', estimatedDays: null });
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const fd = new FormData();
      fd.append('rating', String(rating));
      fd.append('title', reviewTitle);
      fd.append('body', reviewBody);
      if (reviewCity) fd.append('authorCity', reviewCity);
      if (reviewImage) fd.append('image', reviewImage);
      await apiRequest(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: fd,
      });
      notify('success', 'Thank you! Your verified buyer review is live.');
      setReviewTitle('');
      setReviewBody('');
      setReviewImage(null);
      if (slug) void loadProduct(slug);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-[3/4] rounded-md bg-surface-warm animate-pulse" />
        <div className="h-[460px] rounded-md bg-surface-warm animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-on-surface">Garment Not Found</h1>
        <Link to="/shop" className="inline-flex items-center justify-center min-h-[48px] px-6 mt-6 rounded-md bg-primary text-on-primary font-semibold text-sm">
          Return to Shop
        </Link>
      </div>
    );
  }

  const isSaved = wishlistIds.has(product.id);
  const colors = Array.from(new Map(product.variants.map((v) => [v.colorName, v])).values());
  const sizesForColor = product.variants.filter((v) =>
    selectedVariant ? v.colorName === selectedVariant.colorName : true
  );
  const galleryImages =
    selectedVariant?.images && selectedVariant.images.length > 0 ? selectedVariant.images : product.images;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-10 flex flex-col gap-12 pb-28 lg:pb-12">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-on-surface-variant flex items-center gap-2">
        <Link to="/" className="hover:text-primary">Home</Link>
        <span>/</span>
        <Link to={`/shop?category=${product.category?.slug || ''}`} className="hover:text-primary">
          {product.category?.name || 'Shop'}
        </Link>
        <span>/</span>
        <span className="text-on-surface font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Gallery */}
        <div className="lg:col-span-7 flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="relative aspect-[3/4] max-h-[640px] w-full rounded-md overflow-hidden bg-surface-container border border-outline-variant group">
            <SafeImage
              src={galleryImages[activeImage] || galleryImages[0] || ''}
              alt={`${product.name} — ${selectedVariant?.colorName || ''}`}
              className="w-full h-full object-cover cursor-zoom-in"
            />
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom product photo"
              className="absolute bottom-4 right-4 min-w-[44px] min-h-[44px] px-3 rounded-full bg-surface/90 text-on-surface shadow-sm inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <span className="material-symbols-outlined text-[18px]">zoom_in</span>
              <span>Zoom</span>
            </button>
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-24 rounded-sm overflow-hidden border-2 shrink-0 ${
                    activeImage === i ? 'border-primary' : 'border-outline-variant'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-5 flex flex-col gap-6 bg-surface-warm p-6 sm:p-8 rounded-md border border-outline-variant">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              {product.artisanRegion} · {product.woolType}
            </span>
            <h1 className="font-display text-[28px] sm:text-[34px] leading-tight font-semibold text-on-surface">
              {product.name}
            </h1>
            <p className="text-sm text-on-surface-variant">{product.subtitle}</p>
            <div className="flex items-center gap-3 pt-1">
              <span className="font-title text-[26px] font-semibold text-primary tabular-nums">
                ₹{(selectedVariant?.priceInr ?? product.basePriceInr).toLocaleString('en-IN')}
              </span>
              {product.compareAtPriceInr && (
                <span className="text-base text-outline line-through tabular-nums">
                  ₹{product.compareAtPriceInr.toLocaleString('en-IN')}
                </span>
              )}
              <span className="text-xs text-on-surface-variant">+ {product.gstRatePercent}% GST</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-on-surface">
              <span className="material-symbols-outlined text-[16px] text-accent" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
              <span className="font-semibold tabular-nums">{product.ratingAvg.toFixed(1)}</span>
              <span className="text-on-surface-variant">({product.ratingCount} verified reviews)</span>
            </div>
          </div>

          {/* Colour */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-on-surface">
              Colour: <span className="text-on-surface-variant font-normal">{selectedVariant?.colorName}</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button
                  key={c.colorName}
                  type="button"
                  onClick={() => {
                    const match = product.variants.find((v) => v.colorName === c.colorName && v.stock > 0) || c;
                    setSelectedVariant(match);
                    setActiveImage(0);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 min-h-[42px] rounded-md border text-xs font-semibold ${
                    selectedVariant?.colorName === c.colorName
                      ? 'border-primary bg-surface'
                      : 'border-outline-variant bg-surface/60'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full border border-outline/40" style={{ backgroundColor: c.colorHex }} />
                  <span>{c.colorName}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Size */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface">Size</span>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="text-xs font-semibold text-primary underline"
              >
                Size &amp; Fit Guide
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {sizesForColor.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stock === 0}
                  onClick={() => setSelectedVariant(v)}
                  className={`min-w-[56px] min-h-[44px] px-3 rounded-md border text-xs font-semibold transition-colors ${
                    selectedVariant?.id === v.id
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface text-on-surface border-outline-variant hover:border-primary'
                  } disabled:opacity-40 disabled:line-through`}
                >
                  {v.size}
                </button>
              ))}
            </div>
            {selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= selectedVariant.lowStockThreshold && (
              <p className="text-xs font-semibold text-primary">
                Hurry — only {selectedVariant.stock} piece(s) left in this size!
              </p>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center border border-outline-variant rounded-md bg-surface">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-12 flex items-center justify-center font-semibold"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(selectedVariant?.stock ?? 5, q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-12 flex items-center justify-center font-semibold"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedVariant || selectedVariant.stock === 0}
              onClick={() => selectedVariant && void addToCart(selectedVariant.id, quantity)}
              className="flex-1 min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {selectedVariant?.stock === 0 ? 'Sold Out' : 'Add to Bag'}
            </button>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className={`min-w-[48px] min-h-[48px] rounded-md border border-outline-variant bg-surface flex items-center justify-center ${
                isSaved ? 'text-primary' : 'text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}>
                favorite
              </span>
            </button>
          </div>

          {/* Pincode Checker */}
          <form onSubmit={checkPincode} className="pt-4 border-t border-outline-variant flex flex-col gap-2">
            <label htmlFor="pin-check" className="text-xs font-semibold text-on-surface">
              Check Delivery &amp; COD Availability
            </label>
            <div className="flex gap-2">
              <input
                id="pin-check"
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit pincode (e.g. 110024)"
                className="flex-1 min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm tabular-nums"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-md bg-secondary text-on-secondary text-xs font-semibold hover:bg-surface-container-high"
              >
                Check
              </button>
            </div>
            {pincodeResult && (
              <p className={`text-xs ${pincodeResult.serviceable ? 'text-success' : 'text-error'}`}>
                {pincodeResult.message}
              </p>
            )}
          </form>

          {/* Details & Care */}
          <div className="pt-4 border-t border-outline-variant flex flex-col gap-3 text-sm text-on-surface-variant">
            <p>{product.description}</p>
            <div className="bg-surface p-3.5 rounded-sm border border-outline-variant text-xs flex flex-col gap-1">
              <strong className="text-on-surface">Wool Care Instructions</strong>
              <span>{product.careInstructions}</span>
              <span className="text-on-surface-variant">Garment Weight: {product.weightGrams}g</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="border-t border-outline-variant pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 flex flex-col gap-4">
          <h2 className="font-headline text-[26px] font-semibold text-on-surface">
            Verified Buyer Reviews ({product.reviews?.length ?? 0})
          </h2>
          {!product.reviews || product.reviews.length === 0 ? (
            <p className="text-sm text-on-surface-variant bg-surface-warm p-6 rounded-md border border-outline-variant">
              No written reviews yet for this batch. Be the first verified patron to share your experience.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {product.reviews.map((rev) => (
                <article key={rev.id} className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5 text-accent">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <span key={i} className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                          star
                        </span>
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-success">Verified Buyer</span>
                  </div>
                  <h3 className="font-title text-sm font-semibold text-on-surface">{rev.title}</h3>
                  <p className="text-sm text-on-surface-variant">{rev.body}</p>
                  {rev.imageUrl && (
                    <div className="w-24 h-24 rounded-sm overflow-hidden mt-1 border border-outline-variant">
                      <SafeImage src={rev.imageUrl} alt={rev.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <p className="text-xs text-outline">
                    {rev.authorName} · {rev.authorCity} · {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface-warm p-6 rounded-md border border-outline-variant h-fit">
          <h3 className="font-headline text-[20px] font-semibold text-on-surface mb-2">Write a Review</h3>
          <p className="text-xs text-on-surface-variant mb-4">
            Reviews are unlocked exclusively for verified buyers who have ordered this garment.
          </p>
          {!user ? (
            <Link
              to="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-xs font-semibold"
            >
              Sign in with OTP to Review
            </Link>
          ) : (
            <form onSubmit={handleReviewSubmit} className="flex flex-col gap-3">
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                aria-label="Rating"
                className="min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm"
              >
                <option value={5}>5 Stars — Exceptional Warmth</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Needs Improvement</option>
              </select>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Headline (e.g. Zero itchiness in Shimla)"
                className="min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm"
              />
              <input
                type="text"
                value={reviewCity}
                onChange={(e) => setReviewCity(e.target.value)}
                placeholder="Your City (optional)"
                className="min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm"
              />
              <textarea
                required
                rows={3}
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                placeholder="Share fit, warmth, and wool softness feedback..."
                className="p-3 rounded-md bg-surface border border-outline-variant text-sm"
              />
              <label className="text-xs text-on-surface-variant flex flex-col gap-1">
                <span>Upload garment photo (optional)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setReviewImage(e.target.files?.[0] || null)}
                  className="text-xs"
                />
              </label>
              <button
                type="submit"
                disabled={submittingReview}
                className="min-h-[46px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
              >
                {submittingReview ? 'Submitting...' : 'Submit Verified Review'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="border-t border-outline-variant pt-10 flex flex-col gap-6">
          <h2 className="font-headline text-[26px] font-semibold text-on-surface">
            You May Also Love
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Add-to-Bag Bar */}
      <div className="lg:hidden fixed bottom-16 inset-x-0 z-20 bg-surface border-t border-outline-variant px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-on-surface truncate max-w-[160px]">{product.name}</p>
          <p className="text-sm font-semibold text-primary tabular-nums">
            ₹{(selectedVariant?.priceInr ?? product.basePriceInr).toLocaleString('en-IN')}
          </p>
        </div>
        <button
          type="button"
          disabled={!selectedVariant || selectedVariant.stock === 0}
          onClick={() => selectedVariant && void addToCart(selectedVariant.id, quantity)}
          className="min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-xs font-semibold"
        >
          Add to Bag
        </button>
      </div>

      {/* Zoom Modal */}
      {zoomOpen && (
        <div className="fixed inset-0 z-50 bg-charcoal/85 flex items-center justify-center p-4" onClick={() => setZoomOpen(false)}>
          <div className="max-w-3xl max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom"
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-surface text-on-surface flex items-center justify-center shadow"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
            <SafeImage
              src={galleryImages[activeImage] || galleryImages[0] || ''}
              alt={product.name}
              className="max-h-[85vh] w-auto rounded-md object-contain"
            />
          </div>
        </div>
      )}

      {/* Size Chart Modal */}
      {sizeChartOpen && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4" onClick={() => setSizeChartOpen(false)}>
          <div className="bg-surface rounded-md max-w-lg w-full p-6 border border-outline-variant flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-xl font-semibold">Eloura Size Chart (Inches)</h3>
              <button type="button" onClick={() => setSizeChartOpen(false)} className="p-2">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-surface-warm border-b border-outline-variant text-left">
                  <th className="p-2.5">Size</th>
                  <th className="p-2.5">Chest</th>
                  <th className="p-2.5">Length</th>
                  <th className="p-2.5">Shoulder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant tabular-nums">
                <tr><td className="p-2.5 font-semibold">S</td><td className="p-2.5">38"</td><td className="p-2.5">25.5"</td><td className="p-2.5">16.5"</td></tr>
                <tr><td className="p-2.5 font-semibold">M</td><td className="p-2.5">40"</td><td className="p-2.5">26.5"</td><td className="p-2.5">17.5"</td></tr>
                <tr><td className="p-2.5 font-semibold">L</td><td className="p-2.5">42"</td><td className="p-2.5">27.5"</td><td className="p-2.5">18.5"</td></tr>
                <tr><td className="p-2.5 font-semibold">XL</td><td className="p-2.5">44"</td><td className="p-2.5">28.5"</td><td className="p-2.5">19.5"</td></tr>
              </tbody>
            </table>
            <p className="text-xs text-on-surface-variant">
              Hand-knitted wool relaxes gently by 0.5" after the first wear. Free 14-day size exchange included.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
