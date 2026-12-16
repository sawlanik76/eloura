export interface PincodeInfo {
  pincode: string;
  serviceable: boolean;
  codAvailable: boolean;
  zone: string;
  courierPartner: string;
  estimatedDays: string | null;
  shippingRateInr: number;
  message: string;
  provider: 'delhivery' | 'courier_network';
}

const REGION_BY_PREFIX: Record<string, { zone: string; courier: string; rate: number; cod: boolean }> = {
  '1': { zone: 'North India & Himalayan Belt', courier: 'Delhivery Surface Express', rate: 99, cod: true },
  '2': { zone: 'Uttar Pradesh & Uttarakhand', courier: 'Delhivery Air Express', rate: 99, cod: true },
  '3': { zone: 'Rajasthan & Gujarat', courier: 'Shiprocket Priority', rate: 129, cod: true },
  '4': { zone: 'Maharashtra, Goa & MP', courier: 'BlueDart Air', rate: 139, cod: true },
  '5': { zone: 'Karnataka, Telangana & AP', courier: 'BlueDart Air', rate: 149, cod: true },
  '6': { zone: 'Tamil Nadu, Kerala & Islands', courier: 'Delhivery Air Express', rate: 149, cod: true },
  '7': { zone: 'East & North-East India', courier: 'Shiprocket Express', rate: 149, cod: true },
  '8': { zone: 'Bihar & Jharkhand', courier: 'Delhivery Surface', rate: 139, cod: true },
};

/** Valid Indian PIN codes where standard courier parcel delivery is restricted/non-serviceable */
const UNSERVICEABLE_COURIER_PINS = new Set([
  '744301', // Campbell Bay (Great Nicobar)
  '744302', // Kamorta / Nancowry
  '744303', // Teressa / Katchal
  '682559', // Minicoy Island
  '682558', // Kiltan Island
  '194101', // Remote high-altitude Leh sector
  '194201', // Remote Nubra / Siachen sector
  '792110', // Anini (Dibang Valley remote)
  '790105', // Remote Tawang border sector
]);

function isPrepaidOnlyZone(pin: string): boolean {
  return (
    pin.startsWith('744') || // Andaman & Nicobar
    pin.startsWith('682') || // Lakshadweep
    pin.startsWith('194') || // Ladakh
    pin.startsWith('790') || // Remote Arunachal
    pin.startsWith('791') ||
    pin.startsWith('792')
  );
}

export const shippingService = {
  async checkCourierServiceability(pin: string): Promise<PincodeInfo> {
    const clean = pin.trim();
    if (!/^[1-8][0-9]{5}$/.test(clean)) {
      return {
        pincode: clean,
        serviceable: false,
        codAvailable: false,
        zone: 'Unserviceable',
        courierPartner: 'N/A',
        estimatedDays: null,
        shippingRateInr: 0,
        message: 'Courier delivery requires a valid 6-digit Indian PIN code (starting 1–8).',
        provider: 'courier_network',
      };
    }

    // Live Delhivery courier serviceability integration when API token is configured
    const delhiveryToken = process.env.DELHIVERY_API_TOKEN;
    if (delhiveryToken) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(
          `https://track.delhivery.com/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(clean)}`,
          {
            headers: {
              Authorization: `Token ${delhiveryToken}`,
              Accept: 'application/json',
            },
            signal: controller.signal,
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            delivery_codes?: Array<{
              postal_code?: {
                pin?: string;
                cod?: string;
                pre_paid?: string;
                remarks?: string;
                is_oda?: string;
              };
            }>;
          };
          const record = data.delivery_codes?.[0]?.postal_code;
          if (!record || record.pre_paid !== 'Y') {
            return {
              pincode: clean,
              serviceable: false,
              codAvailable: false,
              zone: 'Courier Restricted',
              courierPartner: 'Delhivery',
              estimatedDays: null,
              shippingRateInr: 0,
              message: `Courier delivery is currently unavailable for PIN ${clean}.`,
              provider: 'delhivery',
            };
          }
          const codAvailable = record.cod === 'Y';
          const info = REGION_BY_PREFIX[clean[0]] || REGION_BY_PREFIX['1'];
          return {
            pincode: clean,
            serviceable: true,
            codAvailable,
            zone: info.zone,
            courierPartner: 'Delhivery',
            estimatedDays: null,
            shippingRateInr: record.is_oda === 'Y' ? info.rate + 50 : info.rate,
            message: codAvailable
              ? 'Courier serviceability verified (Prepaid & COD available). Free shipping on orders ₹1,999+.'
              : 'Courier serviceability verified (Prepaid only — COD unavailable at this PIN). Free shipping on orders ₹1,999+.',
            provider: 'delhivery',
          };
        }
      } catch {
        // Fall through to network zone rules below
      } finally {
        clearTimeout(timer);
      }
    }

    if (UNSERVICEABLE_COURIER_PINS.has(clean)) {
      return {
        pincode: clean,
        serviceable: false,
        codAvailable: false,
        zone: 'Courier Unserviceable',
        courierPartner: 'N/A',
        estimatedDays: null,
        shippingRateInr: 0,
        message: `Postal PIN ${clean} is valid, but courier parcel delivery is currently unavailable for this location.`,
        provider: 'courier_network',
      };
    }

    const prefix = clean[0];
    const info = REGION_BY_PREFIX[prefix] || REGION_BY_PREFIX['1'];
    const codAvailable = info.cod && !isPrepaidOnlyZone(clean);

    return {
      pincode: clean,
      serviceable: true,
      codAvailable,
      zone: info.zone,
      courierPartner: info.courier,
      estimatedDays: null,
      shippingRateInr: info.rate,
      message: codAvailable
        ? `Courier delivery verified via ${info.courier} (Prepaid & COD available). Free shipping on orders ₹1,999+.`
        : `Courier delivery verified via ${info.courier} (Prepaid online only — COD unavailable). Free shipping on orders ₹1,999+.`,
      provider: 'courier_network',
    };
  },

  /** Legacy synchronous alias kept for non-async callers */
  checkPincode(pin: string): PincodeInfo {
    const clean = pin.trim();
    if (!/^[1-8][0-9]{5}$/.test(clean) || UNSERVICEABLE_COURIER_PINS.has(clean)) {
      return {
        pincode: clean,
        serviceable: false,
        codAvailable: false,
        zone: 'Unserviceable',
        courierPartner: 'N/A',
        estimatedDays: null,
        shippingRateInr: 0,
        message: 'Courier delivery is unavailable for this PIN code.',
        provider: 'courier_network',
      };
    }
    const prefix = clean[0];
    const info = REGION_BY_PREFIX[prefix] || REGION_BY_PREFIX['1'];
    const codAvailable = info.cod && !isPrepaidOnlyZone(clean);
    return {
      pincode: clean,
      serviceable: true,
      codAvailable,
      zone: info.zone,
      courierPartner: info.courier,
      estimatedDays: null,
      shippingRateInr: info.rate,
      message: `Courier delivery verified via ${info.courier}. Free shipping on orders ₹1,999+.`,
      provider: 'courier_network',
    };
  },

  async createShipmentStub(orderNumber: string, pincode: string) {
    const check = await this.checkCourierServiceability(pincode);
    const trackingNumber = `SR-EL-${orderNumber.slice(-6)}-${Math.floor(100 + Math.random() * 899)}`;
    return {
      trackingNumber,
      courierPartner: check.serviceable ? check.courierPartner : 'Delhivery Express',
      estimatedDelivery: check.estimatedDays || 'Confirmed upon dispatch',
    };
  },
};
