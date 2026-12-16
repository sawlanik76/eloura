import { Link } from 'react-router-dom';
import { SafeImage } from '../components/SafeImage';

export function AboutPage() {
  return (
    <div className="flex flex-col">
      <section className="bg-surface-warm py-12 sm:py-16 border-b border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
                alt="Eloura — Made by Mother logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-outline-variant"
              />
              <span className="text-xs font-semibold text-primary">
                Eloura — Made by Mother · Shahganj, Agra, UP 282010
              </span>
            </div>
            <h1 className="font-display text-[36px] sm:text-[44px] leading-tight font-semibold text-on-surface text-balance">
              Made by Mother, Knitted by Hand
            </h1>
            <p className="text-base text-on-surface-variant leading-relaxed">
              Rooted in Shahganj, Agra (15/25 Soron Katra Road, Kothi Meena Bazaar), Eloura crafts handmade sweaters for kids to adults with pure, skin-friendly wool—and runs the Eloura Learning Academy to pass hand-knitting mastery to the next generation.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link to="/shop" className="min-h-[48px] px-6 rounded-md bg-primary text-on-primary inline-flex items-center font-label text-sm font-semibold">
                Explore the Collection
              </Link>
              <Link to="/contact" className="min-h-[48px] px-6 rounded-md bg-secondary text-on-secondary inline-flex items-center font-label text-sm font-semibold">
                Join Knitting Academy / Bespoke
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6 aspect-[4/3] rounded-md overflow-hidden border border-outline-variant">
            <SafeImage
              src="/src/assets/images/hero_winter_sweater_1797413047244.jpg"
              alt="Eloura hand-knitted pure merino wool sweater and cream shawl"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section id="academy" className="max-w-[1280px] mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            step: '01. Kids to Adult Hand-Knits',
            text: 'From newborn booties and kids cardigans to adult cable-knit sweaters and shawls, every piece is hand-knitted for bare-skin softness.',
          },
          {
            step: '02. Pure Wool & Natural Wash',
            text: 'We use pure Himalayan merino and lambswool washed gently to preserve warmth without synthetic itchiness.',
          },
          {
            step: '03. Hand-Knitting Learning Academy',
            text: 'Hands-on workshops at our Shahganj, Agra studio teaching classic cable stitches, sizing, and artisan garment finishing.',
          },
        ].map((item) => (
          <article key={item.step} className="bg-surface-warm p-6 rounded-md border border-outline-variant flex flex-col gap-2">
            <h2 className="font-headline text-xl font-semibold text-primary">{item.step}</h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">{item.text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
