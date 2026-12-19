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
    name: 'Floral Wreath Hand-Knitted Kids Sweater',
    subtitle: 'Hand-embroidered 3D floral garland crew-neck pullover in 3 colors',
    description:
      'Cheerful hand-knitted sweaters adorned with raised 3D floral wreath embroidery. Available in Sky Blue (with teddy motif), Peach Blush, and Aqua Blue.',
    woolType: 'Pure Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 650,
    compareAtPriceInr: 999,
    gstRatePercent: 5,
    weightGrams: 250,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image5.webp',
      '/images/catalog/image16.webp',
      '/images/catalog/image9.webp',
      '/images/catalog/v2_image78.webp',
      '/images/catalog/v2_image120.webp',
    ],
    tags: ['kids', 'sweater', 'floral', 'sky-blue', 'peach', 'aqua', 'handmade'],
    variants: [
      { sku: 'EL-SB-2Y', size: '2 Years', colorName: 'Sky Blue', colorHex: '#4A7EB5', priceInr: 650, stock: 14, images: ['/images/catalog/image5.webp', '/images/catalog/image16.webp', '/images/catalog/image9.webp'] },
      { sku: 'EL-SB-3Y', size: '3 Years', colorName: 'Sky Blue', colorHex: '#4A7EB5', priceInr: 650, stock: 10, images: ['/images/catalog/image5.webp', '/images/catalog/image16.webp', '/images/catalog/image9.webp'] },
      { sku: 'EL-FW-PC-23Y', size: '2-3 Years', colorName: 'Peach Blush', colorHex: '#F4A68E', priceInr: 850, stock: 10, images: ['/images/catalog/v2_image78.webp', '/images/catalog/v2_image47.webp', '/images/catalog/v2_image131.webp', '/images/catalog/v2_image114.webp'] },
      { sku: 'EL-FW-AQ-23Y', size: '2-3 Years', colorName: 'Aqua Blue', colorHex: '#20B2C8', priceInr: 850, stock: 10, images: ['/images/catalog/v2_image120.webp', '/images/catalog/v2_image128.webp', '/images/catalog/v2_image77.webp', '/images/catalog/v2_image64.webp'] },
    ],
  },
  {
    slug: 'eloura-emerald-forest-cable-sweater',
    name: 'Heritage Cable-Knit Kids Sweater',
    subtitle: 'Hand-knitted classic braided cable pullover in 7 vibrant colors',
    description:
      'Cozy, heirloom-grade hand-knitted cable pullovers with braided front panels, ribbed cuffs, and skin-friendly wool. Choose from Emerald Green, Warm Caramel, Tangerine Twist, Ocean Twist, Dusty Mauve, and Stone Grey.',
    woolType: 'Pure Himalayan Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 600,
    compareAtPriceInr: 1199,
    gstRatePercent: 5,
    weightGrams: 300,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image28.webp',
      '/images/catalog/image39.webp',
      '/images/catalog/image13.webp',
      '/images/catalog/image1.webp',
      '/images/catalog/v2_image53.webp',
      '/images/catalog/v2_image140.webp',
    ],
    tags: ['kids', 'sweater', 'cable-knit', 'emerald', 'caramel', 'tangerine', 'ocean', 'mauve', 'grey'],
    variants: [
      { sku: 'EL-EM-4Y', size: '4-5 Years', colorName: 'Emerald Green', colorHex: '#1B6B3A', priceInr: 700, stock: 15, images: ['/images/catalog/image28.webp', '/images/catalog/image39.webp', '/images/catalog/image13.webp'] },
      { sku: 'EL-EM-6Y', size: '5-6 Years', colorName: 'Emerald Green', colorHex: '#1B6B3A', priceInr: 700, stock: 9, images: ['/images/catalog/image28.webp', '/images/catalog/image39.webp', '/images/catalog/image13.webp'] },
      { sku: 'EL-EM-23Y', size: '2-3 Years', colorName: 'Emerald Green', colorHex: '#1B6B3A', priceInr: 800, stock: 12, images: ['/images/catalog/v2_image139.webp', '/images/catalog/v2_image136.webp', '/images/catalog/v2_image79.webp', '/images/catalog/v2_image21.webp'] },
      { sku: 'EL-CH-2Y', size: '2 Years', colorName: 'Warm Caramel', colorHex: '#A4642C', priceInr: 600, stock: 14, images: ['/images/catalog/image1.webp', '/images/catalog/image6.webp', '/images/catalog/image12.webp'] },
      { sku: 'EL-CH-23Y', size: '2-3 Years', colorName: 'Warm Caramel', colorHex: '#A4642C', priceInr: 800, stock: 10, images: ['/images/catalog/v2_image17.webp', '/images/catalog/v2_image19.webp', '/images/catalog/v2_image97.webp', '/images/catalog/v2_image46.webp'] },
      { sku: 'EL-TTW-23Y', size: '2-3 Years', colorName: 'Tangerine Twist', colorHex: '#FF6B1A', priceInr: 800, stock: 12, images: ['/images/catalog/v2_image53.webp', '/images/catalog/v2_image86.webp', '/images/catalog/v2_image13.webp', '/images/catalog/v2_image58.webp'] },
      { sku: 'EL-TTW-12Y', size: '12 Years', colorName: 'Tangerine Twist', colorHex: '#FF6B1A', priceInr: 1000, stock: 8, images: ['/images/catalog/v2_image112.webp', '/images/catalog/v2_image24.webp', '/images/catalog/v2_image100.webp', '/images/catalog/v2_image62.webp'] },
      { sku: 'EL-OTW-23Y', size: '2-3 Years', colorName: 'Ocean Blue', colorHex: '#0095D9', priceInr: 800, stock: 11, images: ['/images/catalog/v2_image140.webp', '/images/catalog/v2_image130.webp', '/images/catalog/v2_image3.webp', '/images/catalog/v2_image106.webp'] },
      { sku: 'EL-DM-12Y', size: '12 Years', colorName: 'Dusty Mauve', colorHex: '#A8828B', priceInr: 1000, stock: 8, images: ['/images/catalog/v2_image113.webp', '/images/catalog/v2_image22.webp', '/images/catalog/v2_image36.webp', '/images/catalog/v2_image142.webp'] },
      { sku: 'EL-SG-3Y', size: '3 Years', colorName: 'Stone Grey', colorHex: '#7D807B', priceInr: 900, stock: 10, images: ['/images/catalog/v2_image129.webp', '/images/catalog/v2_image72.webp', '/images/catalog/v2_image44.webp', '/images/catalog/v2_image108.webp'] },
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
    name: 'Pom-Pom Owl Striped Kids Sweater',
    subtitle: 'Playful striped sleeves with winter beanie owl motif in 3 colors',
    description:
      'Hand-knitted kids sweater with charming winter owl appliqué wearing a 3D pom-pom cap and contrast striped sleeves. Available in Meadow & Lemon, Little Cherry Pop (Greige & Red), and Merry Pom-Pom (Crimson Red & Beige).',
    woolType: 'Skin-Friendly Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 550,
    compareAtPriceInr: 899,
    gstRatePercent: 5,
    weightGrams: 230,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image14.webp',
      '/images/catalog/image21.webp',
      '/images/catalog/image4.webp',
      '/images/catalog/v2_image37.webp',
      '/images/catalog/v2_image28.webp',
    ],
    tags: ['kids', 'striped', 'pom-pom', 'owl', '2-years'],
    variants: [
      { sku: 'EL-ML-2Y', size: '2 Years', colorName: 'Meadow & Lemon', colorHex: '#1B8A3E', priceInr: 550, stock: 16, images: ['/images/catalog/image14.webp', '/images/catalog/image21.webp', '/images/catalog/image4.webp'] },
      { sku: 'EL-LCP-2Y', size: '2 Years', colorName: 'Greige & Red', colorHex: '#8E8878', priceInr: 700, stock: 12, images: ['/images/catalog/v2_image37.webp', '/images/catalog/v2_image48.webp', '/images/catalog/v2_image10.webp', '/images/catalog/v2_image7.webp'] },
      { sku: 'EL-MPP-2Y', size: '2 Years', colorName: 'Crimson & Beige', colorHex: '#B81D24', priceInr: 700, stock: 12, images: ['/images/catalog/v2_image28.webp', '/images/catalog/v2_image148.webp', '/images/catalog/v2_image82.webp', '/images/catalog/v2_image132.webp'] },
    ],
  },
  {
    slug: 'eloura-sunshine-teddy-applique-sweater',
    name: 'Teddy Appliqué Peak Kids Sweater',
    subtitle: 'Cream mountain peak with hand-stitched teddy face in 2 colors',
    description:
      'Cheerful hand-knitted sweater featuring a crisp cream peak hem, contrast striped cuffs, and an adorable teddy bear appliqué on the front. Available in Sunshine Yellow and Aqua Blue.',
    woolType: 'Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 600,
    compareAtPriceInr: 999,
    gstRatePercent: 5,
    weightGrams: 245,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image37.webp',
      '/images/catalog/image29.webp',
      '/images/catalog/image34.webp',
      '/images/catalog/v2_image147.webp',
    ],
    tags: ['kids', 'yellow', 'aqua', 'teddy', 'applique'],
    variants: [
      { sku: 'EL-SY-2Y', size: '2 Years', colorName: 'Sunshine Yellow', colorHex: '#F2B705', priceInr: 600, stock: 15, images: ['/images/catalog/image37.webp', '/images/catalog/image29.webp', '/images/catalog/image34.webp'] },
      { sku: 'EL-TA-AQ-23Y', size: '2-3 Years', colorName: 'Aqua Blue', colorHex: '#009EC2', priceInr: 800, stock: 10, images: ['/images/catalog/v2_image147.webp', '/images/catalog/v2_image84.webp', '/images/catalog/v2_image89.webp'] },
    ],
  },
  {
    slug: 'eloura-tritone-diamond-knit-pullover',
    name: 'Three-Tone Colorblock Cable Pullover',
    subtitle: 'Junior color-blocked cable & diamond-knit sweater in 4 colorways',
    description:
      'Sophisticated three-tone color-blocking with intricate cable-knit side panels and central diamond weave. Available in Ivory & Heather Grey, Ivory/Grey/Black, and Slate/Ivory/Crimson.',
    woolType: 'Pure Himalayan Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 750,
    compareAtPriceInr: 1199,
    gstRatePercent: 5,
    weightGrams: 380,
    isBestSeller: true,
    isFeatured: true,
    images: [
      '/images/catalog/image19.webp',
      '/images/catalog/image7.webp',
      '/images/catalog/image24.webp',
      '/images/catalog/v2_image49.webp',
      '/images/catalog/v2_image141.webp',
    ],
    tags: ['kids', 'junior', 'boys', 'colorblock', 'grey', 'black'],
    variants: [
      { sku: 'EL-TT-78Y', size: '7-8 Years', colorName: 'Ivory & Heather Grey', colorHex: '#7A7A7A', priceInr: 750, stock: 11, images: ['/images/catalog/image19.webp', '/images/catalog/image7.webp', '/images/catalog/image24.webp'] },
      { sku: 'EL-TT-8Y', size: '8 Years', colorName: 'Ivory, Grey & Black', colorHex: '#2B2B30', priceInr: 950, stock: 10, images: ['/images/catalog/v2_image49.webp', '/images/catalog/v2_image25.webp', '/images/catalog/v2_image110.webp', '/images/catalog/v2_image52.webp'] },
      { sku: 'EL-TT-12Y', size: '12 Years', colorName: 'Ivory, Slate & Black', colorHex: '#1F1F24', priceInr: 1000, stock: 9, images: ['/images/catalog/v2_image38.webp', '/images/catalog/v2_image27.webp', '/images/catalog/v2_image69.webp', '/images/catalog/v2_image75.webp'] },
      { sku: 'EL-TT-CR-12Y', size: '12 Years', colorName: 'Slate, Ivory & Crimson', colorHex: '#9E1B24', priceInr: 1000, stock: 9, images: ['/images/catalog/v2_image141.webp', '/images/catalog/v2_image41.webp', '/images/catalog/v2_image56.webp', '/images/catalog/v2_image123.webp'] },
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
    name: 'Geometric Striped Junior Pullover',
    subtitle: 'Bold hand-knitted horizontal striped junior sweater in 3 colors',
    description:
      'Modern hand-knitted junior pullover featuring geometric ivory and red contrast stripes. Available in Midnight Black & Crimson, Deep Teal & Ivory, and Royal Blue & Ivory.',
    woolType: 'Pure Combed Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 1000,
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
      '/images/catalog/v2_image40.webp',
      '/images/catalog/v2_image60.webp',
    ],
    tags: ['junior', 'black', 'teal', 'blue', 'striped', '10-12-years'],
    variants: [
      { sku: 'EL-MC-1012Y', size: '10-12 Years', colorName: 'Midnight & Crimson', colorHex: '#1F1F24', priceInr: 1100, stock: 10, images: ['/images/catalog/image33.webp', '/images/catalog/image31.webp', '/images/catalog/image3.webp', '/images/catalog/image26.webp'] },
      { sku: 'EL-DT-10Y', size: '10 Years', colorName: 'Deep Teal & Ivory', colorHex: '#0F5257', priceInr: 1000, stock: 10, images: ['/images/catalog/v2_image40.webp', '/images/catalog/v2_image98.webp', '/images/catalog/v2_image39.webp', '/images/catalog/v2_image107.webp'] },
      { sku: 'EL-RB-10Y', size: '10 Years', colorName: 'Royal Blue & Ivory', colorHex: '#1444A8', priceInr: 1000, stock: 10, images: ['/images/catalog/v2_image60.webp', '/images/catalog/v2_image92.webp', '/images/catalog/v2_image95.webp', '/images/catalog/v2_image35.webp'] },
    ],
  },
  // === NEW DISTINCT DESIGNS FROM UNTITLED DOCUMENT.DOCX ===
  {
    slug: 'eloura-red-mustard-kitty-sweater',
    name: 'Red & Mustard Split Kitty Kids Sweater',
    subtitle: 'Playful two-tone hand-knitted pullover with embroidered kitty motif',
    description: 'Vibrant crimson red and golden mustard color-block kids sweater featuring an adorable split kitty face motif and snug ribbed cuffs. Sized for 2–3 years.',
    woolType: 'Ultra-Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 260,
    isBestSeller: false,
    isFeatured: true,
    images: ['/images/catalog/v2_image90.webp', '/images/catalog/v2_image26.webp', '/images/catalog/v2_image109.webp'],
    tags: ['kids', 'red', 'mustard', 'kitty', '2-3-years'],
    variants: [
      { sku: 'EL-RMK-23Y', size: '2-3 Years', colorName: 'Red & Mustard', colorHex: '#C61C22', priceInr: 800, stock: 12, images: ['/images/catalog/v2_image90.webp', '/images/catalog/v2_image26.webp', '/images/catalog/v2_image109.webp'] },
    ],
  },
  {
    slug: 'eloura-royal-ivory-diamond-sweater',
    name: 'Royal Blue & Ivory Diamond Colorblock Sweater',
    subtitle: 'Two-tone cable & diamond-knit crew pullover for 2–3 years',
    description: 'Rich royal blue and crisp ivory color-blocking with intricate braided side panels and a central diamond-knit pattern.',
    woolType: 'Pure Soft Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 280,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image61.webp', '/images/catalog/v2_image91.webp', '/images/catalog/v2_image12.webp', '/images/catalog/v2_image80.webp'],
    tags: ['kids', 'royal-blue', 'ivory', 'cable-knit', '2-3-years'],
    variants: [
      { sku: 'EL-RBD-23Y', size: '2-3 Years', colorName: 'Royal Blue & Ivory', colorHex: '#123FA6', priceInr: 800, stock: 11, images: ['/images/catalog/v2_image61.webp', '/images/catalog/v2_image91.webp', '/images/catalog/v2_image12.webp', '/images/catalog/v2_image80.webp'] },
    ],
  },
  {
    slug: 'eloura-aqua-reindeer-wreath-sweater',
    name: 'Aqua Reindeer Floral Wreath Sweater',
    subtitle: 'Festive 3D reindeer & floral garland hand-knitted pullover',
    description: 'Bright aqua-blue pure wool sweater featuring a raised Rudolph reindeer face surrounded by a hand-embroidered winter wreath.',
    woolType: 'Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 850,
    compareAtPriceInr: 1199,
    gstRatePercent: 5,
    weightGrams: 270,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image103.webp', '/images/catalog/v2_image102.webp', '/images/catalog/v2_image137.webp', '/images/catalog/v2_image32.webp'],
    tags: ['kids', 'aqua', 'reindeer', 'festive', '2-3-years'],
    variants: [
      { sku: 'EL-ARW-23Y', size: '2-3 Years', colorName: 'Aqua Blue', colorHex: '#17A9C4', priceInr: 850, stock: 10, images: ['/images/catalog/v2_image103.webp', '/images/catalog/v2_image102.webp', '/images/catalog/v2_image137.webp', '/images/catalog/v2_image32.webp'] },
    ],
  },
  {
    slug: 'eloura-clown-applique-kids-sweater',
    name: 'Clown Appliqué Hand-Knitted Kids Sweater',
    subtitle: 'Playful 3D character appliqué pullover in 2 bright colorways',
    description: 'Adorable hand-knitted kids sweater with a joyful clown appliqué and contrast ribbed hem. Available in Sky Blue & Teal and Aqua & Coral Pink.',
    woolType: 'Skin-Friendly Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 850,
    compareAtPriceInr: 1199,
    gstRatePercent: 5,
    weightGrams: 265,
    isBestSeller: false,
    isFeatured: true,
    images: ['/images/catalog/v2_image1.webp', '/images/catalog/v2_image143.webp', '/images/catalog/v2_image101.webp', '/images/catalog/v2_image146.webp'],
    tags: ['kids', 'applique', 'sky-blue', 'aqua', 'coral', '2-3-years'],
    variants: [
      { sku: 'EL-CLW-ST-23Y', size: '2-3 Years', colorName: 'Sky Blue & Teal', colorHex: '#5A94C8', priceInr: 850, stock: 9, images: ['/images/catalog/v2_image1.webp', '/images/catalog/v2_image143.webp', '/images/catalog/v2_image29.webp', '/images/catalog/v2_image88.webp'] },
      { sku: 'EL-CLW-AC-23Y', size: '2-3 Years', colorName: 'Aqua & Coral Pink', colorHex: '#EB5E7C', priceInr: 850, stock: 9, images: ['/images/catalog/v2_image101.webp', '/images/catalog/v2_image146.webp', '/images/catalog/v2_image54.webp', '/images/catalog/v2_image45.webp'] },
    ],
  },
  {
    slug: 'eloura-little-snow-buddy-sweater',
    name: 'Little Snow Buddy – Aqua & Ivory Scarf Sweater',
    subtitle: 'Hand-knitted polar bear motif with 3D fringed scarf sleeves',
    description: 'ELOURA Little Snow Buddy features crisp aqua-and-ivory striped sleeves and a cute snow bear wearing a real miniature hand-knitted fringed scarf.',
    woolType: 'Ultra-Soft Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 850,
    compareAtPriceInr: 1199,
    gstRatePercent: 5,
    weightGrams: 275,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image145.webp', '/images/catalog/v2_image81.webp', '/images/catalog/v2_image138.webp', '/images/catalog/v2_image4.webp'],
    tags: ['kids', 'aqua', 'ivory', 'snow-buddy', 'scarf', '2-3-years'],
    variants: [
      { sku: 'EL-LSB-23Y', size: '2-3 Years', colorName: 'Aqua & Ivory', colorHex: '#0DA2C2', priceInr: 850, stock: 12, images: ['/images/catalog/v2_image145.webp', '/images/catalog/v2_image81.webp', '/images/catalog/v2_image138.webp', '/images/catalog/v2_image4.webp'] },
    ],
  },
  {
    slug: 'eloura-floral-handknitted-hoodie',
    name: 'Floral Hand-Knitted Kids Hoodie',
    subtitle: 'Cozy pocket hoodie with hand-embroidered blooms in 2 colors',
    description: 'Adorable hooded woollen pullover with delicate floral embroidery on the front kangaroo pocket. Available in Snowberry Charm (Black & White) and Silver Meadow (Heather Grey).',
    woolType: 'Soft Combed Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 800,
    compareAtPriceInr: 1149,
    gstRatePercent: 5,
    weightGrams: 290,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image67.webp', '/images/catalog/v2_image42.webp', '/images/catalog/v2_image51.webp', '/images/catalog/v2_image34.webp'],
    tags: ['kids', 'hoodie', 'floral', 'snowberry', 'silver-meadow', '2-years'],
    variants: [
      { sku: 'EL-FH-BW-2Y', size: '2 Years', colorName: 'Snowberry Black & Ivory', colorHex: '#1F1F24', priceInr: 800, stock: 10, images: ['/images/catalog/v2_image67.webp', '/images/catalog/v2_image42.webp', '/images/catalog/v2_image122.webp', '/images/catalog/v2_image121.webp'] },
      { sku: 'EL-FH-GR-2Y', size: '2 Years', colorName: 'Silver Meadow Grey', colorHex: '#808480', priceInr: 800, stock: 10, images: ['/images/catalog/v2_image51.webp', '/images/catalog/v2_image34.webp', '/images/catalog/v2_image76.webp', '/images/catalog/v2_image96.webp'] },
    ],
  },
  {
    slug: 'eloura-blush-midnight-cardigan',
    name: 'Blush & Midnight Striped Cardigan',
    subtitle: 'Soft pastel blush pink buttoned cardigan with midnight stripes',
    description: 'ELOURA Blush & Midnight Cardigan is hand-knitted for effortless layering with bold midnight-charcoal horizontal stripes and wooden front buttons. Sized for 3 years.',
    woolType: 'Soft Baby Merino Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'cardigans',
    basePriceInr: 750,
    compareAtPriceInr: 1049,
    gstRatePercent: 5,
    weightGrams: 270,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image94.webp', '/images/catalog/v2_image105.webp', '/images/catalog/v2_image15.webp', '/images/catalog/v2_image11.webp'],
    tags: ['kids', 'girls', 'cardigan', 'pink', 'blush', '3-years'],
    variants: [
      { sku: 'EL-BM-3Y', size: '3 Years', colorName: 'Blush & Midnight', colorHex: '#F3B4C4', priceInr: 750, stock: 12, images: ['/images/catalog/v2_image94.webp', '/images/catalog/v2_image105.webp', '/images/catalog/v2_image15.webp', '/images/catalog/v2_image11.webp'] },
    ],
  },
  {
    slug: 'eloura-charcoal-pink-cable-stripe-sweater',
    name: 'Charcoal & Bubblegum Pink Cable Sweater',
    subtitle: 'Textured braided cable pullover with bold pink chest band',
    description: 'Eye-catching charcoal grey hand-knitted cable sweater accented with a soft bubblegum-pink colorblock stripe across the chest and sleeves. Sized for 2–3 years.',
    woolType: 'Pure Soft Merino',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'sweaters',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 275,
    isBestSeller: false,
    isFeatured: true,
    images: ['/images/catalog/v2_image111.webp', '/images/catalog/v2_image149.webp', '/images/catalog/v2_image104.webp', '/images/catalog/v2_image14.webp'],
    tags: ['kids', 'charcoal', 'pink', 'cable-knit', '2-3-years'],
    variants: [
      { sku: 'EL-CPK-23Y', size: '2-3 Years', colorName: 'Charcoal & Pink', colorHex: '#F26B9E', priceInr: 800, stock: 10, images: ['/images/catalog/v2_image111.webp', '/images/catalog/v2_image149.webp', '/images/catalog/v2_image104.webp', '/images/catalog/v2_image14.webp'] },
    ],
  },
  {
    slug: 'eloura-playful-car-striped-sweater',
    name: 'Playful Car & Traffic Signal Striped Sweater',
    subtitle: 'Cream & multicolor striped pullover with knitted car motif',
    description: 'Charming cream, yellow, green, and navy striped hand-knitted sweater decorated with a cute teal car and traffic signal appliqué. Sized for 2–3 years.',
    woolType: 'Skin-Friendly Baby Wool',
    artisanRegion: 'Shahganj, Agra',
    categorySlug: 'kids',
    basePriceInr: 800,
    compareAtPriceInr: 1099,
    gstRatePercent: 5,
    weightGrams: 260,
    isBestSeller: true,
    isFeatured: true,
    images: ['/images/catalog/v2_image70.webp', '/images/catalog/v2_image63.webp', '/images/catalog/v2_image30.webp', '/images/catalog/v2_image50.webp'],
    tags: ['kids', 'boys', 'car', 'striped', 'cream', '2-3-years'],
    variants: [
      { sku: 'EL-CAR-23Y', size: '2-3 Years', colorName: 'Cream & Multicolor', colorHex: '#189A4B', priceInr: 800, stock: 11, images: ['/images/catalog/v2_image70.webp', '/images/catalog/v2_image63.webp', '/images/catalog/v2_image30.webp', '/images/catalog/v2_image50.webp'] },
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
      const existingProdImgs = JSON.parse(existing.imagesJson || '[]') as string[];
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
          ...(existingProdImgs.length === 0 ? { imagesJson: JSON.stringify(item.images) } : {}),
          tagsJson: JSON.stringify(item.tags),
        },
      });
      for (const v of item.variants) {
        const vImgs = v.images || item.images;
        const existingVar = await prisma.productVariant.findUnique({ where: { sku: v.sku } });
        const existingVarImgs = existingVar ? (JSON.parse(existingVar.imagesJson || '[]') as string[]) : [];
        await prisma.productVariant.upsert({
          where: { sku: v.sku },
          update: {
            productId: existing.id,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            priceInr: v.priceInr,
            ...(existingVarImgs.length === 0 ? { imagesJson: JSON.stringify(vImgs) } : {}),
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
