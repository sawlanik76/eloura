import { prisma } from './prisma.ts';

export async function seedOperationsData() {
  // 1. Seed Raw Wool & Poly Bag (Panni) Materials
  const existingMaterials = await prisma.rawMaterial.count();
  if (existingMaterials === 0) {
    await prisma.rawMaterial.createMany({
      data: [
        {
          sku: 'RAW-MER-IVR-4P',
          name: 'Himalayan Merino Yarn 4-Ply (Ivory)',
          category: 'wool_yarn',
          unit: 'kg',
          stockQty: 62.5,
          reorderLevel: 25,
          supplier: 'Kinnaur Pastoral Cooperative',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'RAW-MER-MRN-4P',
          name: 'Himalayan Merino Yarn 4-Ply (Deep Maroon)',
          category: 'wool_yarn',
          unit: 'kg',
          stockQty: 18.0,
          reorderLevel: 25,
          supplier: 'Amritsar Dye Works',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'RAW-PASH-GLD',
          name: 'Kashmiri Pashmina Blend Cones (Gold Warp)',
          category: 'wool_yarn',
          unit: 'kg',
          stockQty: 9.5,
          reorderLevel: 12,
          supplier: 'Kullu Loom Guild',
          hubLocation: 'Agra Knitting Academy',
        },
        {
          sku: 'RAW-LMB-CHR',
          name: 'First-Shear Lambswool Yarn (Charcoal)',
          category: 'wool_yarn',
          unit: 'kg',
          stockQty: 44.0,
          reorderLevel: 20,
          supplier: 'Kangra Wool Spinners',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'PKG-PANNI-12X16',
          name: 'Biodegradable Garment Poly Bags (Pannī 12×16")',
          category: 'packaging',
          unit: 'pcs',
          stockQty: 420,
          reorderLevel: 500,
          supplier: 'Agra EcoPack Industries',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'PKG-DUSTBAG-CTN',
          name: 'Breathable Cotton Keepsake Dustbags (Branded)',
          category: 'packaging',
          unit: 'pcs',
          stockQty: 680,
          reorderLevel: 250,
          supplier: 'Panipat Textile Craft',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'PKG-THERMAL-LBL',
          name: '4×6" Thermal Barcode & AWB Label Rolls',
          category: 'packaging',
          unit: 'rolls',
          stockQty: 6,
          reorderLevel: 10,
          supplier: 'Agra EcoPrint Mart',
          hubLocation: 'Agra Hub',
        },
        {
          sku: 'ACC-CEDAR-BLK',
          name: 'Himalayan Deodar Cedarwood Anti-Moth Blocks',
          category: 'accessories',
          unit: 'pcs',
          stockQty: 310,
          reorderLevel: 150,
          supplier: 'Mandi Woodcraft Guild',
          hubLocation: 'Agra Knitting Academy',
        },
      ],
    });
  }

  // 2. Seed HRMS & Hub Staff (9 members: 7 active, 3 packers on floor)
  const existingStaff = await prisma.staffMember.count();
  if (existingStaff === 0) {
    const now = new Date();
    await prisma.staffMember.createMany({
      data: [
        { employeeCode: 'MW-EMP-001', name: 'Eloura Studio Founder', roleTitle: 'Owner', hub: 'Agra Hub', phone: '+919810000001', shift: 'Day (9 AM - 7 PM)', monthlySalaryInr: 95000, status: 'present', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-002', name: 'Kavita Verma', roleTitle: 'Store Manager', hub: 'Agra Hub', phone: '+919810000002', shift: 'Day (9 AM - 6 PM)', monthlySalaryInr: 42000, status: 'present', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-003', name: 'Gurpreet Singh', roleTitle: 'Packer', hub: 'Agra Hub', phone: '+919815501122', shift: 'Morning (8 AM - 5 PM)', monthlySalaryInr: 18500, status: 'on_floor', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-004', name: 'Sunil Kumar', roleTitle: 'Packer', hub: 'Agra Hub', phone: '+919815501123', shift: 'Morning (8 AM - 5 PM)', monthlySalaryInr: 18000, status: 'on_floor', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-005', name: 'Manjeet Kaur', roleTitle: 'Packer', hub: 'Agra Hub', phone: '+919815501124', shift: 'Day (10 AM - 7 PM)', monthlySalaryInr: 18500, status: 'on_floor', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-006', name: 'Rajesh Thakur', roleTitle: 'Dispatch Lead', hub: 'Agra Hub', phone: '+919815501125', shift: 'Day (10 AM - 7 PM)', monthlySalaryInr: 26000, status: 'present', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-007', name: 'Savita Devi', roleTitle: 'Master Knitter', hub: 'Agra Knitting Academy', phone: '+919418002211', shift: 'Day (9 AM - 5 PM)', monthlySalaryInr: 28000, status: 'present', lastCheckInAt: now },
        { employeeCode: 'MW-EMP-008', name: 'Harshdeep Gill', roleTitle: 'QC Inspector', hub: 'Agra Hub', phone: '+919815501126', shift: 'Evening (1 PM - 9 PM)', monthlySalaryInr: 22000, status: 'off_duty' },
        { employeeCode: 'MW-EMP-009', name: 'Neha Sharma', roleTitle: 'Master Knitter', hub: 'Agra Knitting Academy', phone: '+919418002212', shift: 'Day (9 AM - 5 PM)', monthlySalaryInr: 25000, status: 'leave' },
      ],
    });
  }

  // Idempotent sync for existing dev.db rows when migrating from legacy Malik Woollens branding to Eloura
  await prisma.user.updateMany({
    where: { email: 'owner@malikwoollens.in' },
    data: { email: 'owner@eloura.in', name: 'Eloura Studio Founder' },
  });
  await prisma.user.updateMany({
    where: { email: 'staff@malikwoollens.in' },
    data: { email: 'staff@eloura.in' },
  });
  await prisma.staffMember.updateMany({
    where: { name: 'Arjun Malik' },
    data: { name: 'Eloura Studio Founder' },
  });
  await prisma.staffMember.updateMany({
    where: { hub: 'Ludhiana Hub' },
    data: { hub: 'Agra Hub' },
  });
  await prisma.staffMember.updateMany({
    where: { hub: 'Shimla Atelier' },
    data: { hub: 'Agra Knitting Academy' },
  });
  await prisma.rawMaterial.updateMany({
    where: { hubLocation: 'Ludhiana Hub' },
    data: { hubLocation: 'Agra Hub' },
  });
  await prisma.rawMaterial.updateMany({
    where: { hubLocation: 'Shimla Atelier' },
    data: { hubLocation: 'Agra Knitting Academy' },
  });
  await prisma.rawMaterial.updateMany({
    where: { supplier: 'Ludhiana PrintMart' },
    data: { supplier: 'Agra EcoPrint Mart' },
  });
  await prisma.rawMaterial.updateMany({
    where: { supplier: 'Punjab EcoPack Industries' },
    data: { supplier: 'Agra EcoPack Industries' },
  });
  const legacyPosts = await prisma.blogPost.findMany({
    where: {
      OR: [
        { authorName: { contains: 'Malik' } },
        { body: { contains: 'Malik Woollens' } },
      ],
    },
  });
  for (const post of legacyPosts) {
    await prisma.blogPost.update({
      where: { id: post.id },
      data: {
        authorName: post.authorName
          .replace(/Malik Woollens Styling Desk/g, 'Eloura Styling Desk')
          .replace(/Harpreet Malik, Master Weaver/g, 'Eloura Master Knitter')
          .replace(/Aarav Malik/g, 'Eloura Knitting Academy'),
        body: post.body.replace(/Malik Woollens/g, 'Eloura — Made by Mother'),
      },
    });
  }

  // 3. Seed realistic multi-day operations orders if fewer than 8 exist
  const orderCount = await prisma.order.count();
  if (orderCount < 8) {
    const variants = await prisma.productVariant.findMany({
      include: { product: true },
      take: 12,
    });
    if (variants.length >= 4) {
      const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
      const samples = [
        {
          orderNumber: 'MW-2026-000129',
          status: 'Placed',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Priya Kapoor',
          shippingPhone: '+919811400129',
          shippingLine1: 'B-19, Sarabha Nagar',
          shippingCity: 'Ludhiana',
          shippingState: 'Punjab',
          shippingPincode: '141001',
          courierPartner: 'Delhivery Surface Express',
          trackingNumber: 'DLV-MW-90129',
          isPriorityExpress: true,
          packedBy: null,
          barcodeVerified: false,
          createdAt: daysAgo(0),
          vIdx: 0,
          qty: 1,
        },
        {
          orderNumber: 'MW-2026-000128',
          status: 'Confirmed',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Vikram Mehta',
          shippingPhone: '+919820100128',
          shippingLine1: '14, Pali Hill, Bandra West',
          shippingCity: 'Mumbai',
          shippingState: 'Maharashtra',
          shippingPincode: '400050',
          courierPartner: 'BlueDart Air',
          trackingNumber: 'BD-MW-90128',
          isPriorityExpress: true,
          packedBy: null,
          barcodeVerified: false,
          createdAt: daysAgo(0),
          vIdx: 1,
          qty: 2,
        },
        {
          orderNumber: 'MW-2026-000127',
          status: 'Packed',
          paymentMethod: 'COD',
          paymentStatus: 'COD Pending',
          shippingName: 'Sunita Verma',
          shippingPhone: '+919818200127',
          shippingLine1: 'H-72, Civil Lines',
          shippingCity: 'Jaipur',
          shippingState: 'Rajasthan',
          shippingPincode: '302006',
          courierPartner: 'Shiprocket Priority',
          trackingNumber: 'SR-MW-90127',
          isPriorityExpress: false,
          packedBy: 'Gurpreet Singh',
          barcodeVerified: true,
          createdAt: daysAgo(0),
          vIdx: 2,
          qty: 1,
        },
        {
          orderNumber: 'MW-2026-000126',
          status: 'Confirmed',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Kabir Ahluwalia',
          shippingPhone: '+919872000126',
          shippingLine1: 'Sector 18-D, House 204',
          shippingCity: 'Chandigarh',
          shippingState: 'Chandigarh',
          shippingPincode: '160018',
          courierPartner: 'Delhivery Surface Express',
          trackingNumber: 'DLV-MW-90126',
          isPriorityExpress: false,
          packedBy: null,
          barcodeVerified: false,
          createdAt: daysAgo(1),
          vIdx: 3,
          qty: 2,
        },
        {
          orderNumber: 'MW-2026-000125',
          status: 'Shipped',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Devika Joshi',
          shippingPhone: '+919810900125',
          shippingLine1: '21, Rajpur Road',
          shippingCity: 'Dehradun',
          shippingState: 'Uttarakhand',
          shippingPincode: '248001',
          courierPartner: 'BlueDart Air',
          trackingNumber: 'BD-MW-90125',
          isPriorityExpress: true,
          packedBy: 'Sunil Kumar',
          barcodeVerified: true,
          createdAt: daysAgo(2),
          vIdx: 0,
          qty: 2,
        },
        {
          orderNumber: 'MW-2026-000124',
          status: 'Delivered',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Nitin Bansal',
          shippingPhone: '+919811500124',
          shippingLine1: 'D-88, Vasant Vihar',
          shippingCity: 'New Delhi',
          shippingState: 'Delhi',
          shippingPincode: '110057',
          courierPartner: 'Delhivery Air Express',
          trackingNumber: 'DLV-MW-90124',
          isPriorityExpress: false,
          packedBy: 'Manjeet Kaur',
          barcodeVerified: true,
          createdAt: daysAgo(3),
          vIdx: 1,
          qty: 1,
        },
        {
          orderNumber: 'MW-2026-000123',
          status: 'Returned',
          paymentMethod: 'RAZORPAY',
          paymentStatus: 'Paid',
          shippingName: 'Simranjeet Gill',
          shippingPhone: '+919876100123',
          shippingLine1: 'Model Town Extension',
          shippingCity: 'Jalandhar',
          shippingState: 'Punjab',
          shippingPincode: '144003',
          courierPartner: 'Delhivery Reverse',
          trackingNumber: 'REV-MW-90123',
          isPriorityExpress: false,
          packedBy: 'Gurpreet Singh',
          barcodeVerified: true,
          returnScannedIn: false,
          createdAt: daysAgo(4),
          vIdx: 2,
          qty: 1,
        },
        {
          orderNumber: 'MW-2026-000122',
          status: 'Delivered',
          paymentMethod: 'COD',
          paymentStatus: 'Paid',
          shippingName: 'Aarav Kulkarni',
          shippingPhone: '+919822300122',
          shippingLine1: 'Koregaon Park Lane 5',
          shippingCity: 'Pune',
          shippingState: 'Maharashtra',
          shippingPincode: '411001',
          courierPartner: 'BlueDart Air',
          trackingNumber: 'BD-MW-90122',
          isPriorityExpress: false,
          packedBy: 'Manjeet Kaur',
          barcodeVerified: true,
          createdAt: daysAgo(5),
          vIdx: 3,
          qty: 3,
        },
      ];

      for (const s of samples) {
        const exists = await prisma.order.findUnique({ where: { orderNumber: s.orderNumber } });
        if (exists) continue;
        const v = variants[s.vIdx % variants.length];
        const subtotal = v.priceInr * s.qty;
        const gst = Math.round((subtotal * v.product.gstRatePercent) / 100);
        const total = subtotal + gst;
        await prisma.order.create({
          data: {
            orderNumber: s.orderNumber,
            status: s.status,
            paymentMethod: s.paymentMethod,
            paymentStatus: s.paymentStatus,
            subtotalInr: subtotal,
            discountInr: 0,
            gstInr: gst,
            shippingInr: 0,
            grandTotalInr: total,
            shippingName: s.shippingName,
            shippingPhone: s.shippingPhone,
            shippingLine1: s.shippingLine1,
            shippingCity: s.shippingCity,
            shippingState: s.shippingState,
            shippingPincode: s.shippingPincode,
            courierPartner: s.courierPartner,
            trackingNumber: s.trackingNumber,
            estimatedDelivery: s.status === 'Delivered' ? 'Delivered' : 'Confirmed upon dispatch',
            isPriorityExpress: s.isPriorityExpress,
            packedBy: s.packedBy,
            barcodeVerified: s.barcodeVerified,
            returnScannedIn: s.returnScannedIn ?? false,
            createdAt: s.createdAt,
            items: {
              create: [
                {
                  productId: v.productId,
                  variantId: v.id,
                  productName: v.product.name,
                  variantLabel: `${v.colorName} · ${v.size}`,
                  sku: v.sku,
                  unitPriceInr: v.priceInr,
                  gstRatePercent: v.product.gstRatePercent,
                  quantity: s.qty,
                  lineTotalInr: subtotal,
                },
              ],
            },
            history: {
              create: [{ status: s.status, note: `Synced from storefront (${s.status})` }],
            },
          },
        });
      }
    }
  }
}

if (process.argv[1]?.endsWith('seed-ops.ts')) {
  seedOperationsData()
    .then(() => {
      console.log('Operations data seeded cleanly.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Operations seed failed:', err);
      process.exit(1);
    });
}
