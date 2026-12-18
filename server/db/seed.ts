import { prisma } from './prisma.ts';
import { syncCatalogFromDocument } from './catalog-from-doc.ts';

const IMG = {
  hero1: '/src/assets/images/hero_winter_sweater_1797413047244.jpg',
  hero2: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
  catSweaters: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
  catCardigans: '/src/assets/images/prod_merino_cardigan_1797413048083.jpg',
  catShawls: '/src/assets/images/prod_kullu_shawl_1797413047748.jpg',
  catMufflers: '/src/assets/images/prod_lambswool_muffler_1797413048351.jpg',
  catCapsSocks: '/src/assets/images/prod_himachal_cap_1797343105974.jpg',
  catJackets: '/src/assets/images/prod_nanda_jacket_1797343106580.jpg',
  catKids: '/src/assets/images/prod_kids_sweater_1797343106571.jpg',
  prodKinnaur: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
  prodShawl: '/src/assets/images/prod_kullu_shawl_1797413047748.jpg',
  prodCardigan: '/src/assets/images/prod_merino_cardigan_1797413048083.jpg',
  prodMuffler: '/src/assets/images/prod_lambswool_muffler_1797413048351.jpg',
  capLocal: '/src/assets/images/prod_himachal_cap_1797343105974.jpg',
  socksLocal: '/src/assets/images/prod_thermal_socks_1797343106360.jpg',
  jacketLocal: '/src/assets/images/prod_nanda_jacket_1797343106580.jpg',
  kidsLocal: '/src/assets/images/prod_kids_sweater_1797343106571.jpg',
  stoleLocal: '/src/assets/images/prod_pashmina_stole_1797343107799.jpg',
  turtleneckLocal: '/src/assets/images/prod_turtleneck_pullover_1797343106658.jpg',
};

const CATEGORY_LOCAL_IMAGE: Record<string, string> = {
  sweaters: IMG.catSweaters,
  cardigans: IMG.catCardigans,
  shawls: IMG.catShawls,
  mufflers: IMG.catMufflers,
  caps: IMG.capLocal,
  socks: IMG.socksLocal,
  jackets: IMG.jacketLocal,
  kids: IMG.kidsLocal,
};

const PRODUCT_LOCAL_IMAGES: Record<string, string[]> = {
  'kinnaur-cable-knit-sweater': [IMG.prodKinnaur, IMG.turtleneckLocal, IMG.hero1],
  'kullu-maroon-wool-shawl': [IMG.prodShawl, IMG.stoleLocal, IMG.hero1],
  'shimla-merino-cardigan': [IMG.prodCardigan, IMG.prodKinnaur],
  'ladakh-herringbone-muffler': [IMG.prodMuffler, IMG.stoleLocal],
  'spiti-ribbed-turtleneck-pullover': [IMG.turtleneckLocal, IMG.prodKinnaur],
  'dhauladhar-fair-isle-sweater': [IMG.prodKinnaur, IMG.turtleneckLocal],
  'nanda-devi-wool-nehru-jacket': [IMG.jacketLocal, IMG.prodMuffler],
  'zanskar-gold-border-pashmina-stole': [IMG.stoleLocal, IMG.prodShawl],
  'manali-fair-isle-wool-cap': [IMG.capLocal, IMG.socksLocal],
  'rohtang-thermal-merino-socks': [IMG.socksLocal, IMG.capLocal],
  'chamba-pine-kids-cardigan': [IMG.kidsLocal, IMG.prodCardigan],
  'dalhousie-shawl-collar-cardigan': [IMG.prodCardigan, IMG.turtleneckLocal],
  'pahadi-boiled-wool-field-jacket': [IMG.jacketLocal, IMG.prodCardigan],
  'kaza-raglan-crewneck-sweater': [IMG.turtleneckLocal, IMG.prodKinnaur],
  'mandi-honeycomb-wool-cardigan': [IMG.prodCardigan, IMG.kidsLocal],
  'palampur-botanical-border-shawl': [IMG.prodShawl, IMG.stoleLocal],
  'srinagar-checks-lambswool-muffler': [IMG.prodMuffler, IMG.prodShawl],
  'kufri-ribbed-watch-cap': [IMG.capLocal, IMG.prodMuffler],
  'keylong-expedition-wool-socks': [IMG.socksLocal, IMG.capLocal],
  'narkanda-quilted-wool-overshirt': [IMG.jacketLocal, IMG.prodKinnaur],
  'solan-kids-hooded-wool-pullover': [IMG.kidsLocal, IMG.prodKinnaur],
  'tirthan-v-neck-heritage-vest': [IMG.turtleneckLocal, IMG.prodCardigan],
  'gulmarg-cashmere-touch-muffler': [IMG.prodMuffler, IMG.stoleLocal],
  'kinnaur-kids-booties-cap-set': [IMG.kidsLocal, IMG.capLocal],
};

const BLOG_LOCAL_IMAGES: Record<string, string> = {
  'why-unblended-himalayan-merino-stays-warm-for-decades': IMG.hero1,
  'complete-wool-care-washing-and-cedar-storage-guide': IMG.prodKinnaur,
  'inside-the-kinnaur-and-kullu-womens-knitting-cooperatives': IMG.prodShawl,
  'layering-guide-for-sub-zero-himalayan-travel': IMG.jacketLocal,
};

async function syncSeededLocalMedia() {
  const categories = await prisma.category.findMany();
  for (const cat of categories) {
    const localImg = CATEGORY_LOCAL_IMAGE[cat.slug];
    if (localImg && cat.imageUrl !== localImg && cat.imageUrl.includes('lh3.googleusercontent.com')) {
      await prisma.category.update({ where: { id: cat.id }, data: { imageUrl: localImg } });
    }
  }

  const products = await prisma.product.findMany();
  for (const prod of products) {
    const localImgs = PRODUCT_LOCAL_IMAGES[prod.slug];
    if (localImgs && prod.imagesJson.includes('lh3.googleusercontent.com')) {
      await prisma.product.update({
        where: { id: prod.id },
        data: { imagesJson: JSON.stringify(localImgs) },
      });
    }
  }

  const posts = await prisma.blogPost.findMany();
  for (const post of posts) {
    const localCover = BLOG_LOCAL_IMAGES[post.slug];
    if (localCover && post.coverImage.includes('lh3.googleusercontent.com')) {
      await prisma.blogPost.update({ where: { id: post.id }, data: { coverImage: localCover } });
    }
  }
}

export async function seedDatabase() {
  const existingCategories = await prisma.category.count();
  if (existingCategories > 0) {
    await syncSeededLocalMedia();
    await syncCatalogFromDocument();
    return { seeded: false, message: 'Database already populated (real catalog synced)' };
  }

  const categoriesData = [
    { name: 'Sweaters', slug: 'sweaters', description: 'Hand-knitted Himalayan cable & ribbed pure wool pullovers', imageUrl: IMG.catSweaters, sortOrder: 1 },
    { name: 'Cardigans', slug: 'cardigans', description: 'Buttoned heirloom merino cardigans crafted in small lots', imageUrl: IMG.catCardigans, sortOrder: 2 },
    { name: 'Shawls', slug: 'shawls', description: 'Handwoven Kullu & Kashmiri pashmina-blend wool shawls', imageUrl: IMG.catShawls, sortOrder: 3 },
    { name: 'Mufflers', slug: 'mufflers', description: 'Soft lambswool scarves and herringbone winter wraps', imageUrl: IMG.catMufflers, sortOrder: 4 },
    { name: 'Caps', slug: 'caps', description: 'Fair Isle and ribbed mountain wool beanies', imageUrl: IMG.capLocal, sortOrder: 5 },
    { name: 'Socks', slug: 'socks', description: 'Thick thermal merino wool socks for sub-zero warmth', imageUrl: IMG.socksLocal, sortOrder: 6 },
    { name: 'Jackets', slug: 'jackets', description: 'Tailored tweed, Nehru & boiled-wool winter coats', imageUrl: IMG.jacketLocal, sortOrder: 7 },
    { name: 'Kids', slug: 'kids', description: 'Lanolin-washed, itch-free woolens for children', imageUrl: IMG.kidsLocal, sortOrder: 8 },
  ];

  const categoryMap: Record<string, string> = {};
  for (const cat of categoriesData) {
    const created = await prisma.category.create({ data: cat });
    categoryMap[cat.slug] = created.id;
  }

  type ProductSeed = {
    name: string;
    slug: string;
    subtitle: string;
    description: string;
    woolType: string;
    artisanRegion: string;
    categorySlug: string;
    basePriceInr: number;
    compareAtPriceInr?: number;
    gstRatePercent: number;
    weightGrams: number;
    isBestSeller?: boolean;
    isFeatured?: boolean;
    ratingAvg: number;
    images: string[];
    colors: { name: string; hex: string }[];
    sizes: string[];
    stockPattern: number[];
  };

  const productsSeed: ProductSeed[] = [
    {
      name: 'Kinnaur Cable-Knit Sweater',
      slug: 'kinnaur-cable-knit-sweater',
      subtitle: '100% Pure Merino · Ivory',
      description: 'Hand-knitted over 22 hours by master artisans in Kinnaur using unblended Himalayan merino wool. Features heritage rope-cable panels that trap warmth without bulk.',
      woolType: '100% Pure Himalayan Merino',
      artisanRegion: 'Kinnaur, Himachal Pradesh',
      categorySlug: 'sweaters',
      basePriceInr: 4299,
      compareAtPriceInr: 4999,
      gstRatePercent: 12,
      weightGrams: 540,
      isBestSeller: true,
      isFeatured: true,
      ratingAvg: 4.9,
      images: [IMG.prodKinnaur, IMG.catSweaters, IMG.turtleneckLocal],
      colors: [{ name: 'Ivory', hex: '#F3EDE0' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [5, 3, 7, 4],
    },
    {
      name: 'Kullu Maroon Wool Shawl',
      slug: 'kullu-maroon-wool-shawl',
      subtitle: 'Handwoven Pashmina Blend',
      description: 'Woven on traditional pit-looms in the Kullu valley with intricate gold-beige border motifs and fine twisted fringe. Warm enough for frosty evenings, light enough to drape effortlessly.',
      woolType: '80% Pure Merino, 20% Kashmiri Pashmina',
      artisanRegion: 'Kullu Valley, Himachal Pradesh',
      categorySlug: 'shawls',
      basePriceInr: 5499,
      compareAtPriceInr: 6299,
      gstRatePercent: 5,
      weightGrams: 410,
      isBestSeller: true,
      isFeatured: true,
      ratingAvg: 5.0,
      images: [IMG.prodShawl, IMG.catShawls, IMG.stoleLocal],
      colors: [{ name: 'Deep Maroon', hex: '#7B1E2B' }, { name: 'Antique Gold', hex: '#C9A24D' }],
      sizes: ['Free Size'],
      stockPattern: [2, 6],
    },
    {
      name: 'Shimla Merino Cardigan',
      slug: 'shimla-merino-cardigan',
      subtitle: 'Hand-Knitted · Wool Beige',
      description: 'Our signature winter layering piece with carved buffalo-horn buttons, deep welt pockets, and lanolin-softened merino yarn that feels gentle on bare skin.',
      woolType: '100% Combed Merino Wool',
      artisanRegion: 'Shimla, Himachal Pradesh',
      categorySlug: 'cardigans',
      basePriceInr: 3899,
      compareAtPriceInr: 4499,
      gstRatePercent: 12,
      weightGrams: 490,
      isBestSeller: true,
      isFeatured: true,
      ratingAvg: 4.8,
      images: [IMG.prodCardigan, IMG.catCardigans],
      colors: [{ name: 'Wool Beige', hex: '#E8DCC8' }, { name: 'Charcoal', hex: '#2B2B2B' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [8, 6, 5, 3],
    },
    {
      name: 'Ladakh Herringbone Muffler',
      slug: 'ladakh-herringbone-muffler',
      subtitle: 'Pure Lambswool · Charcoal',
      description: 'Generously proportioned winter muffler woven in classic herringbone twill from first-shear lambswool. Finished with hand-knotted tassels.',
      woolType: '100% First-Shear Lambswool',
      artisanRegion: 'Leh & Manali Guild',
      categorySlug: 'mufflers',
      basePriceInr: 1699,
      compareAtPriceInr: 1999,
      gstRatePercent: 5,
      weightGrams: 220,
      isBestSeller: true,
      isFeatured: true,
      ratingAvg: 4.9,
      images: [IMG.prodMuffler, IMG.catMufflers],
      colors: [{ name: 'Charcoal', hex: '#2B2B2B' }, { name: 'Oatmeal', hex: '#D8CCBA' }],
      sizes: ['Free Size'],
      stockPattern: [3, 9],
    },
    {
      name: 'Spiti Ribbed Turtleneck Pullover',
      slug: 'spiti-ribbed-turtleneck-pullover',
      subtitle: 'Chunky Merino · Deep Maroon',
      description: 'Heavy-gauge fisherman rib turtleneck engineered for sub-zero mountain mornings. Naturally breathable and naturally water-repellent.',
      woolType: '100% Highland Merino',
      artisanRegion: 'Agra & Spiti Craft Circle',
      categorySlug: 'sweaters',
      basePriceInr: 4599,
      gstRatePercent: 12,
      weightGrams: 610,
      isFeatured: true,
      ratingAvg: 4.9,
      images: [IMG.turtleneckLocal, IMG.prodKinnaur],
      colors: [{ name: 'Deep Maroon', hex: '#7B1E2B' }, { name: 'Espresso', hex: '#4B3621' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [4, 7, 6, 3],
    },
    {
      name: 'Dhauladhar Fair Isle Sweater',
      slug: 'dhauladhar-fair-isle-sweater',
      subtitle: 'Traditional Yoke Knit · Slate',
      description: 'Circular yoke sweater featuring geometric Dhauladhar mountain motifs knitted seamlessly in 4-ply pure wool.',
      woolType: '100% Pure 4-Ply Wool',
      artisanRegion: 'Kangra, Himachal Pradesh',
      categorySlug: 'sweaters',
      basePriceInr: 4799,
      gstRatePercent: 12,
      weightGrams: 560,
      ratingAvg: 4.7,
      images: [IMG.catSweaters, IMG.prodKinnaur],
      colors: [{ name: 'Slate Cream', hex: '#6B7280' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['M', 'L', 'XL'],
      stockPattern: [6, 5, 4],
    },
    {
      name: 'Nanda Devi Wool Nehru Jacket',
      slug: 'nanda-devi-wool-nehru-jacket',
      subtitle: 'Tailored Herringbone · Charcoal',
      description: 'Structured bandhgala winter jacket tailored from hand-milled Himalayan tweed wool with breathable cotton-twill lining and horn buttons.',
      woolType: '100% Hand-Milled Himalayan Tweed',
      artisanRegion: 'Amritsar Master Tailors',
      categorySlug: 'jackets',
      basePriceInr: 6899,
      compareAtPriceInr: 7699,
      gstRatePercent: 12,
      weightGrams: 780,
      isFeatured: true,
      ratingAvg: 4.9,
      images: [IMG.jacketLocal, IMG.catJackets],
      colors: [{ name: 'Charcoal Tweed', hex: '#3D3B38' }, { name: 'Camel', hex: '#C19A6B' }],
      sizes: ['M', 'L', 'XL'],
      stockPattern: [5, 4, 2],
    },
    {
      name: 'Zanskar Gold-Border Pashmina Stole',
      slug: 'zanskar-gold-border-pashmina-stole',
      subtitle: 'Heirloom Weave · Antique Gold',
      description: 'Finely spun celebratory wool stole woven with antique gold paisley borders on natural ivory warp. Ideal for weddings and winter evenings.',
      woolType: '70% Fine Merino, 30% Pashmina',
      artisanRegion: 'Srinagar & Kullu Artisans',
      categorySlug: 'shawls',
      basePriceInr: 6299,
      gstRatePercent: 5,
      weightGrams: 310,
      ratingAvg: 5.0,
      images: [IMG.stoleLocal, IMG.catShawls],
      colors: [{ name: 'Antique Gold', hex: '#C9A24D' }, { name: 'Ivory', hex: '#FAF7F2' }],
      sizes: ['Free Size'],
      stockPattern: [4, 5],
    },
    {
      name: 'Manali Fair Isle Wool Cap',
      slug: 'manali-fair-isle-wool-cap',
      subtitle: 'Hand-Knitted Beanie · Maroon & Cream',
      description: 'Double-cuffed winter beanie hand-knitted in dense Fair Isle stitch to keep ears warm against biting mountain winds.',
      woolType: '100% Pure Himalayan Wool',
      artisanRegion: 'Manali, Himachal Pradesh',
      categorySlug: 'caps',
      basePriceInr: 999,
      compareAtPriceInr: 1249,
      gstRatePercent: 5,
      weightGrams: 130,
      ratingAvg: 4.8,
      images: [IMG.capLocal, IMG.catCapsSocks],
      colors: [{ name: 'Maroon Cream', hex: '#7B1E2B' }, { name: 'Charcoal', hex: '#2B2B2B' }],
      sizes: ['Free Size'],
      stockPattern: [14, 9],
    },
    {
      name: 'Rohtang Thermal Merino Socks',
      slug: 'rohtang-thermal-merino-socks',
      subtitle: 'Heavy Cushioned Knit · Oatmeal Stripe',
      description: 'Loop-cushioned thermal winter socks spun from soft non-itch merino yarn. Regulates foot warmth indoors and on snowy trails.',
      woolType: '92% Merino Wool, 8% Natural Elastane',
      artisanRegion: 'Agra Studio Guild',
      categorySlug: 'socks',
      basePriceInr: 799,
      gstRatePercent: 5,
      weightGrams: 145,
      ratingAvg: 4.8,
      images: [IMG.socksLocal, IMG.catCapsSocks],
      colors: [{ name: 'Oatmeal Stripe', hex: '#D8CCBA' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['S/M (UK 5-7)', 'L/XL (UK 8-11)'],
      stockPattern: [16, 12],
    },
    {
      name: 'Chamba Pine Kids Cardigan',
      slug: 'chamba-pine-kids-cardigan',
      subtitle: 'Lanolin-Washed · Cream Beige',
      description: 'Gentle, hypoallergenic wool cardigan for children featuring hand-embroidered pine trees and smooth olive-wood buttons.',
      woolType: '100% Baby-Soft Merino',
      artisanRegion: 'Chamba, Himachal Pradesh',
      categorySlug: 'kids',
      basePriceInr: 2299,
      gstRatePercent: 5,
      weightGrams: 270,
      ratingAvg: 4.9,
      images: [IMG.kidsLocal, IMG.catKids],
      colors: [{ name: 'Cream', hex: '#EFE6D5' }, { name: 'Rosewood', hex: '#8F3A46' }],
      sizes: ['2-4 Yrs', '5-7 Yrs', '8-10 Yrs'],
      stockPattern: [7, 6, 5],
    },
    {
      name: 'Dalhousie Shawl-Collar Cardigan',
      slug: 'dalhousie-shawl-collar-cardigan',
      subtitle: 'Heavyweight 6-Ply · Oat Beige',
      description: 'Substantial shawl-collar winter cardigan designed as an outerwear alternative on crisp mornings. Deep patch pockets and honeycomb stitch.',
      woolType: '100% 6-Ply Himalayan Wool',
      artisanRegion: 'Dalhousie, Himachal Pradesh',
      categorySlug: 'cardigans',
      basePriceInr: 4999,
      gstRatePercent: 12,
      weightGrams: 690,
      ratingAvg: 4.8,
      images: [IMG.catCardigans, IMG.prodCardigan],
      colors: [{ name: 'Oat Beige', hex: '#E8DCC8' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [4, 6, 5, 3],
    },
    {
      name: 'Pahadi Boiled-Wool Field Jacket',
      slug: 'pahadi-boiled-wool-field-jacket',
      subtitle: 'Wind-Resistant · Olive Charcoal',
      description: 'Felted boiled-wool jacket naturally resistant to drizzle and mountain gusts, tailored with clean minimalist pockets.',
      woolType: '100% Felted Boiled Wool',
      artisanRegion: 'Amritsar Workshop',
      categorySlug: 'jackets',
      basePriceInr: 7499,
      gstRatePercent: 12,
      weightGrams: 890,
      ratingAvg: 4.9,
      images: [IMG.catJackets, IMG.jacketLocal],
      colors: [{ name: 'Charcoal', hex: '#2B2B2B' }],
      sizes: ['M', 'L', 'XL'],
      stockPattern: [3, 5, 4],
    },
    {
      name: 'Kaza Raglan Crewneck Sweater',
      slug: 'kaza-raglan-crewneck-sweater',
      subtitle: 'Everyday Pure Wool · Burgundy',
      description: 'Clean-lined raglan sleeve crewneck sweater in breathable mid-weight merino. Layers smoothly beneath blazers and coats.',
      woolType: '100% Pure Merino',
      artisanRegion: 'Kullu Craft Collective',
      categorySlug: 'sweaters',
      basePriceInr: 3699,
      gstRatePercent: 12,
      weightGrams: 430,
      ratingAvg: 4.7,
      images: [IMG.turtleneckLocal, IMG.catSweaters],
      colors: [{ name: 'Maroon', hex: '#7B1E2B' }, { name: 'Ivory', hex: '#F3EDE0' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [9, 8, 7, 5],
    },
    {
      name: 'Mandi Honeycomb Wool Cardigan',
      slug: 'mandi-honeycomb-wool-cardigan',
      subtitle: 'Cropped Artisan Knit · Ivory',
      description: 'Textured honeycomb-knit cardigan with tortoiseshell buttons and relaxed drop shoulders.',
      woolType: '100% Himalayan Lambswool',
      artisanRegion: 'Mandi, Himachal Pradesh',
      categorySlug: 'cardigans',
      basePriceInr: 3599,
      gstRatePercent: 12,
      weightGrams: 450,
      ratingAvg: 4.8,
      images: [IMG.prodCardigan, IMG.catCardigans],
      colors: [{ name: 'Ivory', hex: '#F3EDE0' }, { name: 'Dusty Gold', hex: '#C9A24D' }],
      sizes: ['S', 'M', 'L'],
      stockPattern: [6, 7, 4],
    },
    {
      name: 'Palampur Botanical Border Shawl',
      slug: 'palampur-botanical-border-shawl',
      subtitle: 'Hand-Loomed Wool · Sandstone',
      description: 'Generous 2.2-metre winter wrap featuring understated natural-dyed botanical borders on warm sandstone wool.',
      woolType: '100% Natural-Dyed Pure Wool',
      artisanRegion: 'Palampur, Himachal Pradesh',
      categorySlug: 'shawls',
      basePriceInr: 4899,
      gstRatePercent: 5,
      weightGrams: 380,
      ratingAvg: 4.9,
      images: [IMG.catShawls, IMG.prodShawl],
      colors: [{ name: 'Sandstone', hex: '#D6C4A8' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['Free Size'],
      stockPattern: [6, 4],
    },
    {
      name: 'Srinagar Checks Lambswool Muffler',
      slug: 'srinagar-checks-lambswool-muffler',
      subtitle: 'Brushed Soft Check · Maroon Beige',
      description: 'Softly brushed lambswool muffler in heritage maroon and cream windowpane checks.',
      woolType: '100% Brushed Lambswool',
      artisanRegion: 'Kashmir & Punjab Weavers',
      categorySlug: 'mufflers',
      basePriceInr: 1899,
      gstRatePercent: 5,
      weightGrams: 210,
      ratingAvg: 4.8,
      images: [IMG.catMufflers, IMG.prodMuffler],
      colors: [{ name: 'Maroon Check', hex: '#7B1E2B' }],
      sizes: ['Free Size'],
      stockPattern: [11],
    },
    {
      name: 'Kufri Ribbed Watch Cap',
      slug: 'kufri-ribbed-watch-cap',
      subtitle: 'Merino Fisherman Beanie · Charcoal',
      description: 'Classic close-fitting ribbed fisherman cap knitted from elastic pure merino wool that retains its shape season after season.',
      woolType: '100% Pure Merino',
      artisanRegion: 'Shimla Hills Guild',
      categorySlug: 'caps',
      basePriceInr: 899,
      gstRatePercent: 5,
      weightGrams: 115,
      ratingAvg: 4.7,
      images: [IMG.catCapsSocks, IMG.capLocal],
      colors: [{ name: 'Charcoal', hex: '#2B2B2B' }, { name: 'Beige', hex: '#E8DCC8' }],
      sizes: ['Free Size'],
      stockPattern: [15, 10],
    },
    {
      name: 'Keylong Expedition Wool Socks (2-Pack)',
      slug: 'keylong-expedition-wool-socks',
      subtitle: 'Extra-Thick Rib · Charcoal & Cream',
      description: 'Two-pair bundle of heavy winter boot socks designed for Himalayan winters and tiled floors.',
      woolType: '90% Pure Wool, 10% Nylon Heel',
      artisanRegion: 'Lahaul Craft Guild',
      categorySlug: 'socks',
      basePriceInr: 1399,
      gstRatePercent: 5,
      weightGrams: 260,
      ratingAvg: 4.9,
      images: [IMG.socksLocal, IMG.catCapsSocks],
      colors: [{ name: 'Charcoal & Cream', hex: '#444444' }],
      sizes: ['S/M', 'L/XL'],
      stockPattern: [12, 10],
    },
    {
      name: 'Narkanda Quilted Wool Overshirt',
      slug: 'narkanda-quilted-wool-overshirt',
      subtitle: 'Structured Outerwear · Warm Taupe',
      description: 'Relaxed overshirt crafted in heavyweight woven wool with horn snaps and soft cotton flannel lining.',
      woolType: '100% Woven Himalayan Wool',
      artisanRegion: 'Amritsar Workshop',
      categorySlug: 'jackets',
      basePriceInr: 5999,
      gstRatePercent: 12,
      weightGrams: 720,
      ratingAvg: 4.8,
      images: [IMG.jacketLocal, IMG.catJackets],
      colors: [{ name: 'Warm Taupe', hex: '#8A7B6B' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [4, 6, 5, 3],
    },
    {
      name: 'Solan Kids Hooded Wool Pullover',
      slug: 'solan-kids-hooded-wool-pullover',
      subtitle: 'Cloud-Soft Merino · Oatmeal',
      description: 'Cozy hand-knitted kids hooded pullover with kangaroo pocket and zero-itch washed merino yarn.',
      woolType: '100% Baby Merino',
      artisanRegion: 'Solan, Himachal Pradesh',
      categorySlug: 'kids',
      basePriceInr: 2099,
      gstRatePercent: 5,
      weightGrams: 260,
      ratingAvg: 4.9,
      images: [IMG.catKids, IMG.kidsLocal],
      colors: [{ name: 'Oatmeal', hex: '#E8DCC8' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['2-4 Yrs', '5-7 Yrs', '8-10 Yrs'],
      stockPattern: [8, 7, 4],
    },
    {
      name: 'Tirthan V-Neck Heritage Vest',
      slug: 'tirthan-v-neck-heritage-vest',
      subtitle: 'Sleeveless Slipover · Deep Maroon',
      description: 'Refined sleeveless wool sweater vest knitted in fine 2-ply merino for effortless layering over Oxford shirts.',
      woolType: '100% 2-Ply Combed Merino',
      artisanRegion: 'Tirthan Valley Guild',
      categorySlug: 'sweaters',
      basePriceInr: 2899,
      gstRatePercent: 12,
      weightGrams: 310,
      ratingAvg: 4.7,
      images: [IMG.catSweaters, IMG.turtleneckLocal],
      colors: [{ name: 'Maroon', hex: '#7B1E2B' }, { name: 'Charcoal', hex: '#2B2B2B' }],
      sizes: ['S', 'M', 'L', 'XL'],
      stockPattern: [7, 9, 8, 5],
    },
    {
      name: 'Gulmarg Cashmere-Touch Muffler',
      slug: 'gulmarg-cashmere-touch-muffler',
      subtitle: 'Ultra-Fine Merino · Ivory',
      description: 'Featherweight neck wrap with whisper-soft drape for mild winters and travel.',
      woolType: '100% Superfine 18-Micron Merino',
      artisanRegion: 'Kashmir Artisan Guild',
      categorySlug: 'mufflers',
      basePriceInr: 2199,
      gstRatePercent: 5,
      weightGrams: 175,
      ratingAvg: 4.9,
      images: [IMG.prodMuffler, IMG.stoleLocal],
      colors: [{ name: 'Ivory', hex: '#FAF7F2' }, { name: 'Maroon', hex: '#7B1E2B' }],
      sizes: ['Free Size'],
      stockPattern: [8, 6],
    },
    {
      name: 'Kinnaur Kids Booties & Cap Set',
      slug: 'kinnaur-kids-booties-cap-set',
      subtitle: 'Gift Boxed · Cream & Gold',
      description: 'Hand-knitted infant wool booties paired with a matching soft ear-flap beanie in a keepsake cotton pouch.',
      woolType: '100% Extra-Fine Baby Wool',
      artisanRegion: 'Kinnaur Women Cooperative',
      categorySlug: 'kids',
      basePriceInr: 1299,
      gstRatePercent: 5,
      weightGrams: 160,
      ratingAvg: 5.0,
      images: [IMG.kidsLocal, IMG.capLocal],
      colors: [{ name: 'Cream & Gold', hex: '#EFE6D5' }],
      sizes: ['0-12 Mos', '12-24 Mos'],
      stockPattern: [11, 8],
    },
  ];

  const seededProducts: { id: string; name: string; variantId: string; sku: string; price: number }[] = [];

  for (let i = 0; i < productsSeed.length; i++) {
    const p = productsSeed[i];
    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        subtitle: p.subtitle,
        description: p.description,
        woolType: p.woolType,
        careInstructions: 'Cold hand wash gently with mild wool detergent. Do not wring. Dry flat away from direct heat.',
        artisanRegion: p.artisanRegion,
        categoryId: categoryMap[p.categorySlug],
        basePriceInr: p.basePriceInr,
        compareAtPriceInr: p.compareAtPriceInr ?? null,
        gstRatePercent: p.gstRatePercent,
        weightGrams: p.weightGrams,
        isBestSeller: Boolean(p.isBestSeller),
        isFeatured: Boolean(p.isFeatured),
        isActive: true,
        ratingAvg: p.ratingAvg,
        ratingCount: 18 + i * 3,
        imagesJson: JSON.stringify(p.images),
        tagsJson: JSON.stringify([p.categorySlug, 'pure-wool', 'handmade']),
      },
    });

    let variantIdx = 0;
    for (const color of p.colors) {
      for (const size of p.sizes) {
        const stock = p.stockPattern[variantIdx % p.stockPattern.length] ?? 6;
        const sku = `MW-${p.slug.slice(0, 6).toUpperCase()}-${color.name.slice(0, 3).toUpperCase()}-${size.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase()}-${i}${variantIdx}`;
        const v = await prisma.productVariant.create({
          data: {
            productId: created.id,
            sku,
            size,
            colorName: color.name,
            colorHex: color.hex,
            priceInr: p.basePriceInr,
            stock,
            lowStockThreshold: 4,
            isActive: true,
          },
        });
        if (variantIdx === 0) {
          seededProducts.push({ id: created.id, name: created.name, variantId: v.id, sku: v.sku, price: v.priceInr });
        }
        variantIdx++;
      }
    }
  }

  // Coupons
  await prisma.coupon.createMany({
    data: [
      { code: 'WARM15', description: 'Winter Sale: Extra 15% off hand-knitted wool (orders ₹2,000+)', discountType: 'percent', discountValue: 15, minOrderInr: 2000, maxDiscountInr: 1800, isActive: true },
      { code: 'FIRST10', description: 'Welcome Gift: 10% off your first handmade woolen', discountType: 'percent', discountValue: 10, minOrderInr: 999, maxDiscountInr: 1200, isActive: true },
      { code: 'WINTER500', description: 'Flat ₹500 off heirloom orders above ₹4,500', discountType: 'flat', discountValue: 500, minOrderInr: 4500, isActive: true },
      { code: 'HERITAGE20', description: 'VIP Patron 20% privilege (orders ₹6,000+)', discountType: 'percent', discountValue: 20, minOrderInr: 6000, maxDiscountInr: 2500, isActive: true },
    ],
  });

  // Users
  const owner = await prisma.user.create({
    data: { name: 'Eloura Studio Founder', email: 'owner@eloura.in', phone: '+919810000001', role: 'owner', loyaltyPoints: 850, segment: 'vip' },
  });
  await prisma.user.create({
    data: { name: 'Kavita Verma', email: 'staff@eloura.in', phone: '+919810000002', role: 'staff', loyaltyPoints: 120, segment: 'repeat' },
  });
  const customer1 = await prisma.user.create({
    data: { name: 'Ananya Sharma', email: 'ananya.sharma@example.com', phone: '+919876543210', role: 'customer', loyaltyPoints: 340, segment: 'vip' },
  });
  const customer2 = await prisma.user.create({
    data: { name: 'Rohan Malhotra', email: 'rohan.malhotra@example.com', phone: '+919811122233', role: 'customer', loyaltyPoints: 180, segment: 'repeat' },
  });

  await prisma.address.create({
    data: {
      userId: customer1.id,
      fullName: 'Ananya Sharma',
      phone: '+919876543210',
      line1: 'House 42, Sector 9-C',
      line2: 'Near Rose Garden',
      city: 'Chandigarh',
      state: 'Chandigarh',
      pincode: '160009',
      isDefault: true,
    },
  });

  // Reviews
  await prisma.review.createMany({
    data: [
      {
        productId: seededProducts[0].id,
        userId: customer1.id,
        authorName: 'Ananya Sharma',
        authorCity: 'Chandigarh',
        rating: 5,
        title: 'Warm in Manali at -2°C without bulk',
        body: 'The Kinnaur sweater kept me warm in Manali at -2°C without feeling bulky. Zero itchiness even worn over a thin cotton tee.',
        verifiedPurchase: true,
        status: 'approved',
      },
      {
        productId: seededProducts[1].id,
        userId: customer2.id,
        authorName: 'Rohan Malhotra',
        authorCity: 'New Delhi',
        rating: 5,
        title: 'True heirloom quality weave',
        body: 'Gifted the Kullu Maroon Shawl to my mother—the weave and finish feel truly heirloom quality. Rich natural colour.',
        verifiedPurchase: true,
        status: 'approved',
      },
      {
        productId: seededProducts[2].id,
        authorName: 'Meera Nair',
        authorCity: 'Bengaluru',
        rating: 5,
        title: 'Plastic-free packaging and soft merino',
        body: 'Ordered the Shimla cardigan and kids booties. Packaging was plastic-free and delivery took 3 days.',
        verifiedPurchase: true,
        status: 'approved',
      },
      {
        productId: seededProducts[3].id,
        authorName: 'Siddharth Kapoor',
        authorCity: 'Shimla',
        rating: 5,
        title: 'Soft lambswool, sharp herringbone',
        body: 'Wears effortlessly over my wool coat. Dense weave blocks sharp mountain drafts.',
        verifiedPurchase: true,
        status: 'approved',
      },
    ],
  });

  // Sample Orders for immediate tracking & admin preview
  const order1 = await prisma.order.create({
    data: {
      orderNumber: 'MW-2026-000101',
      userId: customer1.id,
      guestEmail: customer1.email,
      guestPhone: customer1.phone,
      status: 'Shipped',
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'Paid',
      razorpayOrderId: 'order_mock_seed_101',
      razorpayPaymentId: 'pay_mock_seed_101',
      subtotalInr: 4299,
      discountInr: 645,
      couponCode: 'WARM15',
      loyaltyRedeemedPoints: 0,
      loyaltyDiscountInr: 0,
      gstInr: 438,
      shippingInr: 0,
      grandTotalInr: 4092,
      shippingName: 'Ananya Sharma',
      shippingPhone: '+919876543210',
      shippingLine1: 'House 42, Sector 9-C',
      shippingCity: 'Chandigarh',
      shippingState: 'Chandigarh',
      shippingPincode: '160009',
      trackingNumber: 'SR-MW-884129',
      courierPartner: 'Delhivery Surface Express',
      estimatedDelivery: '2 Days',
      items: {
        create: [
          {
            productId: seededProducts[0].id,
            variantId: seededProducts[0].variantId,
            productName: seededProducts[0].name,
            variantLabel: 'Ivory · S',
            sku: seededProducts[0].sku,
            unitPriceInr: 4299,
            gstRatePercent: 12,
            quantity: 1,
            lineTotalInr: 4299,
          },
        ],
      },
      history: {
        create: [
          { status: 'Placed', note: 'Order placed online via Razorpay', actorId: customer1.id },
          { status: 'Confirmed', note: 'Payment verified and artisan lot assigned', actorId: owner.id },
          { status: 'Packed', note: 'Plastic-free cotton dustbag packed at Agra Hub', actorId: owner.id },
          { status: 'Shipped', note: 'Dispatched via Delhivery Surface Express (AWB: SR-MW-884129)', actorId: owner.id },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: 'MW-2026-000102',
      userId: customer2.id,
      guestEmail: customer2.email,
      guestPhone: customer2.phone,
      status: 'Delivered',
      paymentMethod: 'COD',
      paymentStatus: 'Paid',
      subtotalInr: 5499,
      discountInr: 0,
      loyaltyRedeemedPoints: 0,
      loyaltyDiscountInr: 0,
      gstInr: 275,
      shippingInr: 0,
      grandTotalInr: 5774,
      shippingName: 'Rohan Malhotra',
      shippingPhone: '+919811122233',
      shippingLine1: 'C-14, Defence Colony',
      shippingCity: 'New Delhi',
      shippingState: 'Delhi',
      shippingPincode: '110024',
      trackingNumber: 'SR-MW-772310',
      courierPartner: 'Shiprocket Priority',
      estimatedDelivery: 'Delivered',
      items: {
        create: [
          {
            productId: seededProducts[1].id,
            variantId: seededProducts[1].variantId,
            productName: seededProducts[1].name,
            variantLabel: 'Deep Maroon · Free Size',
            sku: seededProducts[1].sku,
            unitPriceInr: 5499,
            gstRatePercent: 5,
            quantity: 1,
            lineTotalInr: 5499,
          },
        ],
      },
      history: {
        create: [
          { status: 'Placed', note: 'Cash on Delivery order confirmed', actorId: customer2.id },
          { status: 'Confirmed', note: 'Verified via phone', actorId: owner.id },
          { status: 'Packed', note: 'Wrapped in cedar-scented muslin', actorId: owner.id },
          { status: 'Shipped', note: 'Dispatched via Shiprocket Priority', actorId: owner.id },
          { status: 'Out for delivery', note: 'Out for delivery in South Delhi', actorId: owner.id },
          { status: 'Delivered', note: 'Delivered & COD collected', actorId: owner.id },
        ],
      },
    },
  });

  await prisma.loyaltyTransaction.create({
    data: {
      userId: customer1.id,
      orderId: order1.id,
      pointsDelta: 340,
      reason: 'Welcome & Winter Patron Bonus',
    },
  });

  // Banners & Popups
  const saleEndsAt = new Date(Date.now() + 1000 * 60 * 60 * 6); // 6h from startup
  await prisma.bannerPopup.createMany({
    data: [
      {
        key: 'winter_sale_bar',
        title: 'Winter Sale: Extra 15% Off Hand-Knitted Wool — Use Code WARM15',
        subtitle: 'Free Pan-India express shipping on orders above ₹1,999',
        badgeText: 'Winter 2026',
        ctaText: 'Shop Winter Sale',
        couponCode: 'WARM15',
        discountText: '15% OFF',
        endsAt: saleEndsAt,
        isActive: true,
        priority: 1,
      },
      {
        key: 'welcome_offer',
        title: 'Get 10% off your first handmade woolen',
        subtitle: 'Enter your email or WhatsApp number to receive your instant discount code.',
        badgeText: 'Welcome Gift',
        ctaText: 'Claim 10% Off',
        couponCode: 'FIRST10',
        discountText: '10% OFF',
        isActive: true,
        priority: 2,
      },
      {
        key: 'exit_intent',
        title: 'Before you go — enjoy ₹500 off heirloom woolens',
        subtitle: 'Apply code WINTER500 at checkout on orders above ₹4,500.',
        badgeText: 'Artisan Offer',
        ctaText: 'Apply WINTER500',
        couponCode: 'WINTER500',
        discountText: '₹500 OFF',
        isActive: true,
        priority: 3,
      },
    ],
  });

  // Blog posts
  await prisma.blogPost.createMany({
    data: [
      {
        slug: 'why-unblended-himalayan-merino-stays-warm-for-decades',
        title: 'Why Unblended Himalayan Merino Stays Warm for Decades',
        excerpt: 'Synthetic blends trap sweat and pill in one season. Discover how long-staple mountain wool regulates body heat naturally.',
        body: 'True Himalayan wool fibres carry natural microscopic crimps that trap warm air pockets close to the skin while letting excess moisture vapour escape. At Eloura — Made by Mother, our knitters refuse acrylic or polyester fillers—meaning every cable-knit sweater breathes indoors and insulates outdoors.\n\nEach batch is combed and washed gently with natural lanolin retained, leaving the yarn cloud-soft against bare skin for babies, kids, and adults without chemical softeners.',
        coverImage: IMG.hero2,
        authorName: 'Eloura Master Knitter',
        category: 'Craftsmanship',
        readMinutes: 4,
      },
      {
        slug: 'complete-wool-care-washing-and-cedar-storage-guide',
        title: 'Complete Wool Care: Washing, Drying & Cedar Storage Guide',
        excerpt: 'Three simple seasonal rituals to keep your hand-knitted sweaters and pashmina shawls pill-free for generations.',
        body: 'Pure wool rarely needs frequent washing—airing a sweater overnight on a flat towel refreshes the fibres naturally. When it is time to wash, soak for ten minutes in cool water with a capful of pH-neutral wool wash.\n\nNever twist or hang wet woolens, as water weight stretches the stitches. Press gently inside a dry cotton towel and reshape flat away from sunlight. Store between seasons in breathable cotton bags alongside cedarwood blocks.',
        coverImage: IMG.prodKinnaur,
        authorName: 'Dr. Meenakshi Sharma, Textile Conservator',
        category: 'Care Guide',
        readMinutes: 5,
      },
      {
        slug: 'inside-the-kinnaur-and-kullu-womens-knitting-cooperatives',
        title: 'Inside Eloura’s Hand-Knitting Academy & Women’s Guild',
        excerpt: 'Tracing the 22-hour journey of a single hand-knitted cardigan and how mothers pass hand-knitting mastery to new learners in Agra.',
        body: 'At our Shahganj, Agra studio and mountain artisan circles across Kinnaur and Kullu, mothers and master knitters craft small-batch dyed merino sweaters by hand.\n\nThrough the Eloura Learning Academy, women and aspiring makers learn cast-on foundations, cable motifs, and heirloom finishing side by side—keeping the rhythm of hand tension alive.',
        coverImage: IMG.prodShawl,
        authorName: 'Eloura Knitting Academy',
        category: 'Artisan Stories',
        readMinutes: 6,
      },
      {
        slug: 'layering-guide-for-sub-zero-himalayan-travel',
        title: 'The Three-Layer Wool Guide for Sub-Zero Himalayan Travel',
        excerpt: 'How to pair superfine merino base knits with 6-ply cardigans and herringbone mufflers for effortless cold-weather comfort.',
        body: 'The secret to staying warm without feeling weighed down in Shimla, Manali, or Ladakh is trapped air between breathable wool layers.\n\nStart with a lightweight 2-ply crewneck or thermal merino layer, add a structured cable-knit sweater or Nehru wool jacket, and seal drafts at the collar with a brushed lambswool muffler.',
        coverImage: IMG.jacketLocal,
        authorName: 'Eloura Styling Desk',
        category: 'Winter Styling',
        readMinutes: 4,
      },
    ],
  });

  await syncCatalogFromDocument();
  return { seeded: true, count: seededProducts.length };
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seedDatabase()
    .then((res) => {
      console.log('Seed result:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
