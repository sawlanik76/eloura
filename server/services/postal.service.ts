import {
  inferStatesForPincode,
  isValidIndianPincodeFormat,
  normalizeIndianStateName,
} from '../../shared/indiaAddressData.ts';

export interface PostalLocality {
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
  localities: PostalLocality[];
  suggestedStates: string[];
  message: string;
  source: 'india_post' | 'cache' | 'fallback';
}

interface CacheEntry {
  data: PostalLookupResult;
  expiresAt: number;
}

interface IndiaPostOfficeRaw {
  Name?: string;
  BranchType?: string;
  DeliveryStatus?: string;
  District?: string;
  Division?: string;
  Region?: string;
  Block?: string;
  State?: string;
  Country?: string;
}

interface IndiaPostApiResponse {
  Message?: string;
  Status?: string;
  PostOffice?: IndiaPostOfficeRaw[] | null;
}

const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const FETCH_TIMEOUT_MS = 5000;

const postalCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<PostalLookupResult>>();

function cleanText(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toUpperCase() === 'NA') return null;
  return trimmed;
}

export const postalService = {
  async lookupPincode(rawPin: string): Promise<PostalLookupResult> {
    const pincode = rawPin.trim();

    if (!isValidIndianPincodeFormat(pincode)) {
      return {
        pincode,
        valid: false,
        found: false,
        state: null,
        city: null,
        district: null,
        localities: [],
        suggestedStates: [],
        message: 'Enter a valid 6-digit Indian PIN code (first digit 1–8).',
        source: 'fallback',
      };
    }

    const now = Date.now();
    const cached = postalCache.get(pincode);
    if (cached && cached.expiresAt > now) {
      return { ...cached.data, source: 'cache' };
    }

    const existingFlight = inFlightRequests.get(pincode);
    if (existingFlight) {
      return existingFlight;
    }

    const promise = this.fetchFromIndiaPost(pincode).finally(() => {
      inFlightRequests.delete(pincode);
    });
    inFlightRequests.set(pincode, promise);
    return promise;
  },

  async fetchFromIndiaPost(pincode: string): Promise<PostalLookupResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      // Strict safe digits-only path parameter
      const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ElouraCheckout/1.0',
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const payload = (await res.json()) as IndiaPostApiResponse[];
      const first = Array.isArray(payload) ? payload[0] : null;

      if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice) || first.PostOffice.length === 0) {
        const notFoundResult: PostalLookupResult = {
          pincode,
          valid: false,
          found: false,
          state: null,
          city: null,
          district: null,
          localities: [],
          suggestedStates: [],
          message: `No postal records found for PIN code ${pincode}. Please verify the PIN code.`,
          source: 'india_post',
        };
        postalCache.set(pincode, { data: notFoundResult, expiresAt: Date.now() + CACHE_TTL_MS });
        return notFoundResult;
      }

      const offices = first.PostOffice;
      const rawState = cleanText(offices[0]?.State);
      const canonicalState = normalizeIndianStateName(rawState) || rawState;
      const district = cleanText(offices[0]?.District) || cleanText(offices[0]?.Division) || cleanText(offices[0]?.Region);
      const block = cleanText(offices[0]?.Block);

      // Deduplicate post office localities & prioritize active Delivery branches
      const seenNames = new Set<string>();
      const localities: PostalLocality[] = [];
      for (const po of offices) {
        const name = cleanText(po.Name);
        if (!name) continue;
        const key = name.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        localities.push({
          name,
          branchType: cleanText(po.BranchType) || 'Post Office',
          deliveryStatus: cleanText(po.DeliveryStatus) || 'Delivery',
          block: cleanText(po.Block),
          division: cleanText(po.Division),
        });
      }

      localities.sort((a, b) => {
        const aDel = a.deliveryStatus.toLowerCase() === 'delivery' ? 0 : 1;
        const bDel = b.deliveryStatus.toLowerCase() === 'delivery' ? 0 : 1;
        if (aDel !== bDel) return aDel - bDel;
        return a.name.localeCompare(b.name);
      });

      // Prefer readable City/District name (e.g. "Agra", "Mumbai", "New Delhi" if block/district matches)
      const city = district || block || localities[0]?.name || null;

      const result: PostalLookupResult = {
        pincode,
        valid: true,
        found: true,
        state: canonicalState,
        city,
        district,
        localities,
        suggestedStates: canonicalState ? [canonicalState] : inferStatesForPincode(pincode),
        message: `${localities.length} post office locality${localities.length === 1 ? '' : 'ies'} found in ${city || ''}${canonicalState ? `, ${canonicalState}` : ''}.`,
        source: 'india_post',
      };

      postalCache.set(pincode, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
      return result;
    } catch {
      const suggestedStates = inferStatesForPincode(pincode);
      return {
        pincode,
        valid: true,
        found: false,
        apiUnavailable: true,
        state: suggestedStates.length === 1 ? suggestedStates[0] : null,
        city: null,
        district: null,
        localities: [],
        suggestedStates,
        message: 'Postal lookup service is temporarily unavailable. Please select State and City manually.',
        source: 'fallback',
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
