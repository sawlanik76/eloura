import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import type { Category, Product } from '../types/api';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { useStore } from '../context/StoreContext';

const HERO_SLIDES = [
  {
    badge: 'Eloura · Made by Mother · Winter 2026',
    title: 'Every Stitch Tells a Story',
    subtitle: 'Handmade sweaters from kids to adults — crafted with love by mothers using 100% pure skin-friendly wool, plus our Hand-Knitting Learning Academy in Agra.',
    image: '/images/hero-made-by-mother.webp',
    alt: 'Mother hand-knitting a deep maroon cable sweater beside finished wool sweaters and yarn',
    primaryCta: { label: 'Shop Winter Collection', to: '/shop' },
    secondaryCta: { label: 'Knitting Academy', to: '/about' },
  },
  {
    badge: 'Eloura Learning Academy · Agra',
    title: 'Woven for Winter Warmth',
    subtitle: 'Heirloom hand-knitted cardigans, cable-knit pullovers, and 3-piece kids winter sets made in small batches.',
    image: '/images/catalog/image35.webp',
    alt: 'Pure Ivory Heritage Cable-Knit Sweater crafted by Eloura artisans',
    primaryCta: { label: 'Browse Best Sellers', to: '/shop?sort=rating' },
    secondaryCta: { label: 'Explore Craft & Academy', to: '/about' },
  },
];

const INSTAGRAM_PHOTOS = [
  {
    src: '/images/catalog/image25.webp',
    alt: 'Ivory & Berry Chevron Kids Cardigan',
  },
  {
    src: '/images/catalog/image5.webp',
    alt: 'Sky Blue Floral Wreath Kids Sweater',
  },
  {
    src: '/images/catalog/image15.webp',
    alt: 'Tangerine 3-Piece Sweater, Trouser & Cap Set',
  },
  {
    src: '/images/catalog/image33.webp',
    alt: 'Midnight Black & Crimson Colorblock Pullover',
  },
];

export function HomePage() {
  const { notify } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ categories: Category[] }>('/categories'),
      apiRequest<{ items: Product[] }>('/products?bestSeller=true&limit=4'),
    ])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        setCategories(catRes.categories);
        setBestSellers(prodRes.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await apiRequest('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      setSubscribed(true);
      setNewsletterEmail('');
      notify('success', 'Subscribed to the Winter Dispatch.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Subscription failed.');
    }
  };

  const currentSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="flex flex-col">
      {/* 3. Hero Slider (Responsive: stacked clean on mobile, widescreen overlay on md+) */}
      <section aria-label="Winter Collection Hero" className="bg-surface-warm py-4 sm:py-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8">
          <div className="relative rounded-md overflow-hidden shadow-[0_8px_24px_-4px_rgba(43,43,43,0.08)] bg-charcoal flex flex-col md:block">
            <div className="relative aspect-[16/10] sm:aspect-[16/9] md:aspect-auto md:h-[480px] lg:h-[540px] w-full">
              <SafeImage
                src={currentSlide.image}
                alt={currentSlide.alt}
                priority
                className="w-full h-full object-cover object-[72%_20%] md:object-[78%_20%]"
              />
              <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-charcoal/92 via-charcoal/62 to-transparent" />
            </div>

            <div className="relative md:absolute md:inset-0 flex flex-col justify-center md:max-w-xl p-5 sm:p-8 md:p-12 gap-3.5 sm:gap-5 bg-charcoal md:bg-transparent">
              <span className="self-start inline-flex items-center px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-semibold">
                {currentSlide.badge}
              </span>
              <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[46px] leading-[1.14] font-semibold text-on-charcoal text-balance">
                {currentSlide.title}
              </h1>
              <p className="font-body text-[14px] sm:text-[16px] leading-relaxed text-secondary text-pretty">
                {currentSlide.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={currentSlide.primaryCta.to}
                  className="inline-flex items-center justify-center min-h-[48px] px-5 sm:px-7 py-3 rounded-md bg-primary text-on-primary shadow-sm hover:opacity-95 transition-opacity font-label text-[14px] font-semibold"
                >
                  {currentSlide.primaryCta.label}
                </Link>
                <Link
                  to={currentSlide.secondaryCta.to}
                  className="inline-flex items-center justify-center min-h-[48px] px-5 sm:px-7 py-3 rounded-md bg-secondary text-on-secondary hover:bg-surface-container-high transition-colors font-label text-[14px] font-semibold"
                >
                  {currentSlide.secondaryCta.label}
                </Link>
              </div>
            </div>

            <div className="absolute top-3 right-3 md:top-auto md:bottom-6 md:right-6 flex items-center gap-2 z-10">
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                aria-label="Previous slide"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[48px] sm:min-h-[48px] rounded-full bg-surface/90 text-on-surface shadow-sm hover:bg-surface"
              >
                <span className="material-symbols-outlined text-[22px]">chevron_left</span>
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                aria-label="Next slide"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[48px] sm:min-h-[48px] rounded-full bg-surface/90 text-on-surface shadow-sm hover:bg-surface"
              >
                <span className="material-symbols-outlined text-[22px]">chevron_right</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Trust Strip */}
      <section aria-label="Brand Trust Highlights" className="bg-secondary text-on-secondary border-y border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {[
            { icon: 'verified', label: 'Handmade in India' },
            { icon: 'eco', label: '100% Pure Himalayan Wool' },
            { icon: 'local_shipping', label: 'Free Pan-India Express' },
            { icon: 'autorenew', label: '14-Day Easy Exchange' },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-center gap-2.5 text-center">
              <span className="material-symbols-outlined text-[22px] text-primary shrink-0" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-label text-[13px] sm:text-[14px] font-semibold">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Category Tiles (8 Categories) */}
      <section id="categories" className="py-12 bg-surface">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-[28px] sm:text-[36px] font-semibold text-on-surface">
                Shop by Category
              </h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                Upper wear, lower wear, and heirloom wool accessories
              </p>
            </div>
            <Link to="/shop" className="font-label text-[14px] font-semibold text-primary hover:underline">
              Explore all {categories.reduce((sum, c) => sum + c.productCount, 0) || 'our'} woolens
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-square rounded-md bg-surface-container animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 items-stretch">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${cat.slug}`}
                  className="group bg-surface-warm rounded-md overflow-hidden border border-outline-variant hover:border-primary transition-colors flex flex-col"
                >
                  <div className="aspect-square overflow-hidden bg-surface-container">
                    <SafeImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      thumb
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between">
                    <h3 className="font-title text-[16px] font-semibold text-on-surface group-hover:text-primary">
                      {cat.name}
                    </h3>
                    <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                      {cat.productCount} styles
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Best Sellers Grid */}
      <section id="best-sellers" className="py-12 bg-surface-warm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-[28px] sm:text-[36px] font-semibold text-on-surface">
                Best Sellers
              </h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                Most-loved winter essentials, hand-knitted in limited lots
              </p>
            </div>
            <Link to="/shop" className="font-label text-[14px] font-semibold text-primary hover:underline">
              View full catalog →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-[420px] rounded-md bg-surface animate-pulse border border-outline-variant" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {bestSellers.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Why Our Wool */}
      <section id="why-our-wool" className="py-12 bg-surface">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col gap-8">
          <div className="max-w-prose">
            <h2 className="font-display text-[28px] sm:text-[36px] font-semibold text-on-surface">
              Why Our Wool
            </h2>
            <p className="font-body text-[16px] text-on-surface-variant mt-2">
              Pure, unblended Himalayan wool crafted by hand for warmth that breathes.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {[
              {
                icon: 'spa',
                title: '100% Pure Wool',
                body: 'Ethically sheared Himalayan merino and lambswool with zero acrylic or polyester fillers.',
              },
              {
                icon: 'gesture',
                title: 'Hand-Knitted',
                body: 'Each garment takes 18–24 hours of patient needlework by master artisans in Himachal & Punjab.',
              },
              {
                icon: 'favorite',
                title: 'Skin-Friendly',
                body: 'Combed and naturally lanolin-washed for an itch-free, cloud-soft drape even on bare skin.',
              },
            ].map((card) => (
              <article
                key={card.title}
                className="bg-surface-warm rounded-md p-6 border border-outline-variant flex flex-col gap-3 h-full"
              >
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-secondary text-primary">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    {card.icon}
                  </span>
                </span>
                <h3 className="font-headline text-[18px] font-semibold text-on-surface">{card.title}</h3>
                <p className="font-body text-[14px] text-on-surface-variant">{card.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Customer Reviews */}
      <section id="reviews" className="py-12 bg-surface-warm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h2 className="font-display text-[28px] sm:text-[36px] font-semibold text-on-surface">
              Loved Across Winters
            </h2>
            <span className="font-label text-[14px] font-semibold text-primary tabular-nums">
              4.9 ★ Average from 1,240+ Verified Buyers
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {[
              {
                quote: '“The Kinnaur sweater kept me warm in Manali at -2°C without feeling bulky. Zero itchiness.”',
                author: 'Ananya Sharma · Chandigarh',
              },
              {
                quote: '“Gifted the Kullu Maroon Shawl to my mother—the weave and finish feel truly heirloom quality.”',
                author: 'Rohan Malhotra · New Delhi',
              },
              {
                quote: '“Ordered the Shimla cardigan and kids booties. Packaging was plastic-free and delivery took 3 days.”',
                author: 'Meera Nair · Bengaluru',
              },
            ].map((r) => (
              <article
                key={r.author}
                className="bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.06)] flex flex-col justify-between gap-4 h-full"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-0.5 text-accent" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className="material-symbols-outlined text-[18px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                    ))}
                  </div>
                  <p className="font-body text-[14px] text-on-surface text-pretty">{r.quote}</p>
                </div>
                <p className="font-label text-[12px] font-semibold text-on-surface-variant">{r.author}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Instagram & Facebook Community Grid */}
      <section className="py-12 bg-surface">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[24px] sm:text-[28px] font-semibold text-on-surface">
                From @eloura
              </h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                Made by Mother · Handmade sweaters for kids to adults &amp; Learning Academy (@eloura)
              </p>
            </div>
            <div className="flex items-center gap-4 text-[14px] font-label font-semibold">
              <a
                href="https://instagram.com/eloura"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Instagram
              </a>
              <span aria-hidden="true" className="text-outline">/</span>
              <a
                href="https://facebook.com/eloura"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Facebook
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {INSTAGRAM_PHOTOS.map((img) => (
              <div key={img.alt} className="aspect-square rounded-md overflow-hidden bg-surface-container">
                <SafeImage src={img.src} alt={img.alt} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Newsletter */}
      <section id="newsletter" className="py-12 bg-secondary text-on-secondary">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 lg:gap-8">
          <div className="max-w-md flex flex-col gap-1">
            <h2 className="font-headline text-[24px] sm:text-[28px] font-semibold text-on-secondary">
              Join the Winter Dispatch
            </h2>
            <p className="font-body text-[14px] text-on-secondary">
              Early access to small-batch hand-knits and seasonal wool care guides.
            </p>
          </div>
          <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-md">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 min-h-[48px] px-4 py-3 rounded-md bg-surface text-on-surface placeholder:text-outline border border-outline-variant focus:border-primary text-[14px]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity shrink-0"
            >
              {subscribed ? 'Subscribed!' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
