import { prisma } from './prisma.ts';

export interface DocProductSeed {
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  woolType: string;
  artisanRegion: string;
  categorySlug: string;
  basePriceInr: number;
  compareAtPriceInr?: number;
  gstRatePercent: number;
  weightGrams: number;
  isBestSeller: boolean;
  isFeatured: boolean;
  images: string[];
  tags: string[];
  variants: Array<{
    sku: string;
    size: string;
    colorName: string;
    colorHex: string;
    priceInr: number;
    stock: number;
    images?: string[];
  }>;
}

export const DOC_CATALOG_PRODUCTS: DocProductSeed[] = [
  {
    slug: 'eloura-ivory-berry-chevron-cardigan',
    name: 'Ivory & Berry Chevron Kids Cardigan',
    subtitle: 'Hand-knitted buttoned wool cardigan with berry-pink stripes',
    description:
      'Crafted by hand in Agra using soft, skin-friendly pure baby wool. Features delicate openwork chevron knit across the chest, contrast berry-pink and charcoal lower bands, and matching berry-pink buttons.',
    woolType: 'Soft Baby Merino Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'cardigans',
    basePriceInr: 650,
    compareAtPriceInr: 899,
    gstRatePercent: 5,
    weightGrams: 260,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image25.webp',
      '/images/catalog/image20.webp',
      '/images/catalog/image11.webp',
      '/images/catalog/image30.webp',
      '/images/catalog/image10.webp',
    ],
    tags: ['kids', 'cardigan', 'handmade', 'ivory', 'berry', 'made-by-mother'],
    variants: [
      { sku: 'EL-IB-2Y', size: '2 Years', colorName: 'Ivory & Berry', colorHex: '#F4EFE6', priceInr: 650, stock: 12 },
      { sku: 'EL-IB-3Y', size: '3 Years', colorName: 'Ivory & Berry', colorHex: '#F4EFE6', priceInr: 650, stock: 10 },
      { sku: 'EL-IB-4Y', size: '4 Years', colorName: 'Ivory & Berry', colorHex: '#B84A62', priceInr: 650, stock: 8 },
    ],
  },
  {
    slug: 'eloura-sky-blue-floral-wreath-sweater',
    name: 'Sky Blue Floral Wreath Kids Sweater',
    subtitle: 'Hand-embroidered floral & teddy garland crew-neck pullover',
    description:
      'A cheerful sky-blue hand-knitted sweater adorned with raised floral wreath embroidery and a cute teddy motif on the chest. Finished with a snug ribbed crew neck and cuffs for everyday winter warmth.',
    woolType: 'Pure Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 650,
    compareAtPriceInr: 899,
    gstRatePercent: 5,
    weightGrams: 250,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image5.webp',
      '/images/catalog/image16.webp',
      '/images/catalog/image9.webp',
    ],
    tags: ['kids', 'sweater', 'floral', 'sky-blue', 'handmade'],
    variants: [
      { sku: 'EL-SB-2Y', size: '2 Years', colorName: 'Sky Blue', colorHex: '#4A7EB5', priceInr: 650, stock: 14 },
      { sku: 'EL-SB-3Y', size: '3 Years', colorName: 'Sky Blue', colorHex: '#4A7EB5', priceInr: 650, stock: 10 },
    ],
  },
  {
    slug: 'eloura-emerald-forest-cable-sweater',
    name: 'Heritage Cable-Knit Kids Sweater',
    subtitle: 'Hand-knitted classic cable pullover in Emerald Green & Warm Caramel',
    description:
      'Dense, cozy hand-knitted cable pullover available in rich Emerald Forest Green and Warm Toasted Caramel. Features braided front panels, ribbed cuffs, and soft skin-friendly wool. Emerald measurements: Shoulder 11 in, Chest 28 in, Length 17 in.',
    woolType: 'Pure Himalayan Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 600,
    compareAtPriceInr: 999,
    gstRatePercent: 5,
    weightGrams: 300,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image28.webp',
      '/images/catalog/image39.webp',
      '/images/catalog/image13.webp',
      '/images/catalog/image1.webp',
      '/images/catalog/image6.webp',
      '/images/catalog/image12.webp',
    ],
    tags: ['kids', 'sweater', 'cable-knit', 'emerald', 'caramel', 'green'],
    variants: [
      {
        sku: 'EL-EM-4Y',
        size: '4-5 Years',
        colorName: 'Emerald Green',
        colorHex: '#1B6B3A',
        priceInr: 700,
        stock: 15,
        images: ['/images/catalog/image28.webp', '/images/catalog/image39.webp', '/images/catalog/image13.webp'],
      },
      {
        sku: 'EL-EM-6Y',
        size: '5-6 Years',
        colorName: 'Emerald Green',
        colorHex: '#1B6B3A',
        priceInr: 700,
        stock: 9,
        images: ['/images/catalog/image28.webp', '/images/catalog/image39.webp', '/images/catalog/image13.webp'],
      },
      {
        sku: 'EL-CH-2Y',
        size: '2 Years',
        colorName: 'Warm Caramel',
        colorHex: '#A4642C',
        priceInr: 600,
        stock: 14,
        images: ['/images/catalog/image1.webp', '/images/catalog/image6.webp', '/images/catalog/image12.webp'],
      },
    ],
  },
  {
    slug: 'eloura-sage-maroon-waistcoat-sweater',
    name: 'Sage & Maroon Heritage Waistcoat Sweater',
    subtitle: 'Two-tone waistcoat-style hand-knitted pullover with wooden buttons',
    description:
      'Designed with a charming layered waistcoat look in soft sage green and deep Eloura maroon, finished with pointed hem detailing and wooden buttons down the front. Sized for 4 years.',
    woolType: 'Soft Combed Lambswool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 300,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image17.webp',
      '/images/catalog/image27.webp',
      '/images/catalog/image38.webp',
    ],
    tags: ['kids', 'waistcoat', 'sage', 'maroon', '4-years'],
    variants: [
      { sku: 'EL-SM-4Y', size: '4 Years', colorName: 'Sage & Maroon', colorHex: '#7B1E2B', priceInr: 800, stock: 12 },
    ],
  },
  {
    slug: 'eloura-tangerine-three-piece-knit-set',
    name: 'Tangerine 3-Piece Sweater, Trouser & Cap Set',
    subtitle: 'Complete winter co-ord set with buttoned collar, trousers & beanie',
    description:
      'A complete 3-piece hand-knitted winter ensemble for 2-year-olds in vibrant tangerine orange with a crisp white collared placket, matching drawstring knit trousers, and a cozy beanie cap.',
    woolType: 'Ultra-Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 900,
    compareAtPriceInr: 1299,
    gstRatePercent: 5,
    weightGrams: 420,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image15.webp',
      '/images/catalog/image36.webp',
      '/images/catalog/image23.webp',
    ],
    tags: ['kids', 'set', '3-piece', 'tangerine', 'orange', '2-years'],
    variants: [
      { sku: 'EL-TG-2Y', size: '2 Years', colorName: 'Tangerine Orange', colorHex: '#D9531E', priceInr: 900, stock: 10 },
    ],
  },
  {
    slug: 'eloura-meadow-lemon-owl-sweater',
    name: 'Meadow Green & Lemon Striped Owl Sweater',
    subtitle: 'Playful striped sleeves with winter beanie owl motif',
    description:
      'Bright meadow-green body paired with lemon-yellow striped sleeves and a hand-knitted winter owl wearing a pom-pom cap. Measurements for 2 Years: Shoulder 10 in (25.4 cm), Chest 24 in (60.96 cm), Sleeve 12 in (30.48 cm), Length 15 in (38.1 cm).',
    woolType: 'Skin-Friendly Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 550,
    compareAtPriceInr: 799,
    gstRatePercent: 5,
    weightGrams: 220,
    isBestSeller: false,
    isFeatured: true,
    images: [
      '/images/catalog/image14.webp',
      '/images/catalog/image21.webp',
      '/images/catalog/image4.webp',
    ],
    tags: ['kids', 'striped', 'green', 'yellow', '2-years'],
    variants: [
      { sku: 'EL-ML-2Y', size: '2 Years', colorName: 'Meadow & Lemon', colorHex: '#1B8A3E', priceInr: 550, stock: 16 },
    ],
  },
  {
    slug: 'eloura-sunshine-teddy-applique-sweater',
    name: 'Sunshine Yellow Teddy Appliqué Sweater',
    subtitle: 'Cream color-block peak with hand-stitched teddy bear face',
    description:
      'Cheerful sunshine-yellow hand-knitted sweater featuring a crisp cream peak hem, contrast striped cuffs, and an adorable teddy bear appliqué on the front. Sized for 2 years.',
    woolType: 'Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 600,
    compareAtPriceInr: 849,
    gstRatePercent: 5,
    weightGrams: 240,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image37.webp',
      '/images/catalog/image29.webp',
      '/images/catalog/image34.webp',
    ],
    tags: ['kids', 'yellow', 'teddy', 'applique', '2-years'],
    variants: [
      { sku: 'EL-SY-2Y', size: '2 Years', colorName: 'Sunshine Yellow', colorHex: '#F2B705', priceInr: 600, stock: 15 },
    ],
  },
  {
    slug: 'eloura-tritone-diamond-knit-pullover',
    name: 'Three-Tone Ivory, Charcoal & Grey Pullover',
    subtitle: 'Color-blocked cable & diamond-knit sweater for 7–8 years',
    description:
      'Sophisticated three-tone color-blocking in ivory, charcoal black, and heather grey with intricate cable-knit side panels and a central diamond-knit weave. Sized for 7–8 years.',
    woolType: 'Pure Himalayan Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 750,
    compareAtPriceInr: 1049,
    gstRatePercent: 5,
    weightGrams: 360,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image19.webp',
      '/images/catalog/image7.webp',
      '/images/catalog/image24.webp',
    ],
    tags: ['kids', 'boys', 'colorblock', 'grey', '7-8-years'],
    variants: [
      { sku: 'EL-TT-78Y', size: '7-8 Years', colorName: 'Ivory & Heather Grey', colorHex: '#7A7A7A', priceInr: 750, stock: 11 },
    ],
  },
  {
    slug: 'eloura-ivory-teal-waistcoat-sweater',
    name: 'Ivory & Deep Teal Buttoned Waistcoat Sweater',
    subtitle: 'Hand-knitted cream & teal layered look with wooden buttons',
    description:
      'Crisp ivory-cream sleeves and base paired with a deep teal waistcoat front and wooden buttons. Measurements for 4 Years: Shoulder 10 in (25.4 cm), Chest 26 in (66.04 cm), Sleeve 14 in (35.56 cm), Length 18 in (45.72 cm).',
    woolType: 'Pure Soft Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 300,
    isBestSeller: false,
    isFeatured: true,
    images: [
      '/images/catalog/image2.webp',
      '/images/catalog/image18.webp',
      '/images/catalog/image22.webp',
    ],
    tags: ['kids', 'ivory', 'teal', 'waistcoat', '4-years'],
    variants: [
      { sku: 'EL-IT-4Y', size: '4 Years', colorName: 'Ivory & Deep Teal', colorHex: '#0F5257', priceInr: 800, stock: 10 },
    ],
  },
  {
    slug: 'eloura-pure-ivory-heritage-cable-sweater',
    name: 'Pure Ivory Heritage Cable-Knit Sweater',
    subtitle: 'Timeless all-over cream cable-knit crewneck for 6 years',
    description:
      'Heirloom-grade pure ivory cable-knit pullover with full braided cables front and back. Measurements for 6 Years: Shoulder 11 in (27.94 cm), Chest 30 in (76.2 cm), Sleeve 16 in (40.64 cm), Length 20 in (50.8 cm).',
    woolType: 'Unbleached Himalayan Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 700,
    compareAtPriceInr: 999,
    gstRatePercent: 5,
    weightGrams: 340,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image35.webp',
      '/images/catalog/image32.webp',
      '/images/catalog/image8.webp',
    ],
    tags: ['kids', 'ivory', 'cable-knit', 'classic', '6-years'],
    variants: [
      { sku: 'EL-PI-6Y', size: '6 Years', colorName: 'Pure Ivory', colorHex: '#EFECE6', priceInr: 700, stock: 13 },
    ],
  },
  {
    slug: 'eloura-midnight-crimson-colorblock-pullover',
    name: 'Midnight Black & Crimson Colorblock Pullover',
    subtitle: 'Bold striped junior sweater for 10–12 years',
    description:
      'Modern hand-knitted junior pullover in midnight black with crisp ivory and crimson-red horizontal stripes across the chest and sleeves. Tailored for 10–12 years.',
    woolType: 'Pure Combed Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 1100,
    compareAtPriceInr: 1499,
    gstRatePercent: 5,
    weightGrams: 460,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image33.webp',
      '/images/catalog/image31.webp',
      '/images/catalog/image3.webp',
      '/images/catalog/image26.webp',
    ],
    tags: ['junior', 'black', 'crimson', 'striped', '10-12-years'],
    variants: [
      { sku: 'EL-MC-1012Y', size: '10-12 Years', colorName: 'Midnight & Crimson', colorHex: '#1F1F24', priceInr: 1100, stock: 10 },
    ],
  },
];

const LEGACY_PLACEHOLDER_SLUGS = [
  'kinnaur-cable-knit-sweater',
  'kullu-maroon-wool-shawl',
  'shimla-merino-cardigan',
  'ladakh-herringbone-muffler',
  'spiti-ribbed-turtleneck-pullover',
  'dhauladhar-fair-isle-sweater',
  'nanda-devi-wool-nehru-jacket',
  'zanskar-gold-border-pashmina-stole',
  'manali-fair-isle-wool-cap',
  'rohtang-thermal-merino-socks',
  'chamba-pine-kids-cardigan',
  'dalhousie-shawl-collar-cardigan',
  'pahadi-boiled-wool-field-jacket',
  'kaza-raglan-crewneck-sweater',
  'mandi-honeycomb-wool-cardigan',
  'palampur-botanical-border-shawl',
  'srinagar-checks-lambswool-muffler',
  'kufri-ribbed-watch-cap',
  'keylong-expedition-wool-socks',
  'narkanda-quilted-wool-overshirt',
  'solan-kids-hooded-wool-pullover',
  'tirthan-v-neck-heritage-vest',
  'gulmarg-cashmere-touch-muffler',
  'kinnaur-kids-booties-cap-set',
  'eloura-caramel-honeycomb-turtleneck',
];

export async function syncCatalogFromDocument() {
  // Ensure required categories exist and point to real catalog photos
  const catDefaults: Record<string, { name: string; description: string; imageUrl: string; sortOrder: number }> = {
    sweaters: {
      name: 'Sweaters',
      description: 'Hand-knitted pure wool pullovers crafted with love by mothers',
      imageUrl: '/images/catalog/image35.webp',
      sortOrder: 1,
    },
    cardigans: {
      name: 'Cardigans',
      description: 'Buttoned heirloom hand-knitted cardigans in soft baby wool',
      imageUrl: '/images/catalog/image25.webp',
      sortOrder: 2,
    },
    kids: {
      name: 'Kids',
      description: 'Skin-friendly, itch-free hand-knitted sweaters & co-ord sets for kids',
      imageUrl: '/images/catalog/image5.webp',
      sortOrder: 3,
    },
  };

  const categoryMap: Record<string, string> = {};
  for (const [slug, meta] of Object.entries(catDefaults)) {
    const cat = await prisma.category.upsert({
      where: { slug },
      update: { imageUrl: meta.imageUrl },
      create: { slug, ...meta },
    });
    categoryMap[slug] = cat.id;
  }

  // Deactivate old generic placeholder products so only the real Eloura catalog is shown
  await prisma.product.updateMany({
    where: { slug: { in: LEGACY_PLACEHOLDER_SLUGS } },
    data: { isActive: false, isBestSeller: false, isFeatured: false },
  });

  // Upsert all 12 real products from product document.docx
  for (const item of DOC_CATALOG_PRODUCTS) {
    const categoryId = categoryMap[item.categorySlug] || categoryMap.sweaters;
    const existing = await prisma.product.findUnique({ where: { slug: item.slug } });

    if (!existing) {
      await prisma.product.create({
        data: {
          name: item.name,
          slug: item.slug,
          subtitle: item.subtitle,
          description: item.description,
          woolType: item.woolType,
          careInstructions: 'Gentle hand wash in cold water with mild wool cleanser. Dry flat in shade.',
          artisanRegion: item.artisanRegion,
          categoryId,
          basePriceInr: item.basePriceInr,
          compareAtPriceInr: item.compareAtPriceInr ?? null,
          gstRatePercent: item.gstRatePercent,
          weightGrams: item.weightGrams,
          isBestSeller: item.isBestSeller,
          isFeatured: item.isFeatured,
          isActive: true,
          imagesJson: JSON.stringify(item.images),
          tagsJson: JSON.stringify(item.tags),
          variants: {
            create: item.variants.map((v) => ({
              sku: v.sku,
              size: v.size,
              colorName: v.colorName,
              colorHex: v.colorHex,
              priceInr: v.priceInr,
              stock: v.stock,
              lowStockThreshold: 3,
              imagesJson: JSON.stringify(v.images || item.images),
              isActive: true,
            })),
          },
        },
      });
    } else {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: item.name,
          subtitle: item.subtitle,
          description: item.description,
          woolType: item.woolType,
          artisanRegion: item.artisanRegion,
          categoryId,
          basePriceInr: item.basePriceInr,
          compareAtPriceInr: item.compareAtPriceInr ?? null,
          gstRatePercent: item.gstRatePercent,
          weightGrams: item.weightGrams,
          isBestSeller: item.isBestSeller,
          isFeatured: item.isFeatured,
          isActive: true,
          imagesJson: JSON.stringify(item.images),
          tagsJson: JSON.stringify(item.tags),
        },
      });
      for (const v of item.variants) {
        const vImgs = v.images || item.images;
        await prisma.productVariant.upsert({
          where: { sku: v.sku },
          update: {
            productId: existing.id,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            priceInr: v.priceInr,
            imagesJson: JSON.stringify(vImgs),
            isActive: true,
          },
          create: {
            productId: existing.id,
            sku: v.sku,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            priceInr: v.priceInr,
            stock: v.stock,
            lowStockThreshold: 3,
            imagesJson: JSON.stringify(vImgs),
            isActive: true,
          },
        });
      }
    }
  }
}
