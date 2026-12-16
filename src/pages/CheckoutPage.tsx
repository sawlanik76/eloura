import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { SearchableSelect } from '../components/SearchableSelect';
import {
  INDIA_STATES_AND_UTS,
  getCitiesForState,
  isValidIndianPincodeFormat,
  normalizeIndianStateName,
  validateStateCityPincodeCombination,
} from '../../shared/indiaAddressData';
import type {
  CartSummary,
  CourierServiceabilityResult,
  Order,
  PostalLocalityOption,
  PostalLookupResult,
} from '../types/api';

interface PinLookupCacheEntry {
  postal: PostalLookupResult;
  courier: CourierServiceabilityResult;
}

const clientPinCache = new Map<string, PinLookupCacheEntry>();

export function CheckoutPage() {
  const { user, cart, refreshCart, notify } = useStore();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Structured Indian Delivery Address (PIN code before State & City)
  const [pincode, setPincode] = useState('');
  const [locality, setLocality] = useState('');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [notes, setNotes] = useState('');

  // PIN Lookup & Courier Serviceability State
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [postalResult, setPostalResult] = useState<PostalLookupResult | null>(null);
  const [courierResult, setCourierResult] = useState<CourierServiceabilityResult | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [manualFallbackMode, setManualFallbackMode] = useState(false);
  const [autoFilledFields, setAutoFilledFields] = useState<{ state: boolean; city: boolean }>({
    state: false,
    city: false,
  });

  const [quote, setQuote] = useState<CartSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(() => `ck_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  const abortControllerRef = useRef<AbortController | null>(null);
  const hydratedSavedAddressRef = useRef(false);

  // Mock / Live Razorpay verification modal state
  const [pendingPayment, setPendingPayment] = useState<{
    order: Order;
    razorpayOrderId: string;
    amountPaise: number;
    provider: string;
  } | null>(null);

  // Pre-fill saved user profile & default address once
  useEffect(() => {
    if (!user) return;
    setFullName((v) => v || user.name);
    setEmail((v) => v || user.email || '');
    setPhone((v) => v || user.phone || '');

    if (!hydratedSavedAddressRef.current) {
      const def = user.addresses?.find((a) => a.isDefault) || user.addresses?.[0];
      if (def) {
        hydratedSavedAddressRef.current = true;
        setFullName(def.fullName);
        setPhone(def.phone);
        setLine1(def.line1);
        setLandmark(def.landmark || def.line2 || '');
        setLocality(def.locality || '');
        const normState = normalizeIndianStateName(def.state) || def.state;
        setStateName(normState);
        setCity(def.city);
        setPincode(def.pincode);
      }
    }
  }, [user]);

  // Debounced PIN Code Lookup + Separate Courier Serviceability Check with Caching & AbortController
  useEffect(() => {
    const cleanPin = pincode.trim();

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (cleanPin.length === 0) {
      setPostalResult(null);
      setCourierResult(null);
      setPinError(null);
      setPinLookupLoading(false);
      setManualFallbackMode(false);
      return;
    }

    if (cleanPin.length < 6) {
      setPostalResult(null);
      setCourierResult(null);
      setPinError(null);
      setPinLookupLoading(false);
      return;
    }

    if (!isValidIndianPincodeFormat(cleanPin)) {
      setPostalResult(null);
      setCourierResult(null);
      setPinLookupLoading(false);
      setPinError('Invalid Indian PIN code. PIN codes are 6 digits starting from 1 to 8.');
      return;
    }

    const applyLookupResults = (postal: PostalLookupResult, courier: CourierServiceabilityResult) => {
      setPostalResult(postal);
      setCourierResult(courier);

      if (!postal.valid && !postal.apiUnavailable) {
        setPinError(postal.message || 'Invalid PIN code. Please verify and try again.');
        setManualFallbackMode(false);
        return;
      }

      setPinError(null);

      if (postal.apiUnavailable) {
        setManualFallbackMode(true);
        if (postal.state && !stateName) {
          setStateName(postal.state);
          setAutoFilledFields((prev) => ({ ...prev, state: true }));
        }
      } else {
        setManualFallbackMode(false);
        if (postal.state) {
          setStateName(postal.state);
        }
        const resolvedCity = postal.city || postal.district || '';
        if (resolvedCity) {
          setCity(resolvedCity);
        }
        setAutoFilledFields({
          state: Boolean(postal.state),
          city: Boolean(resolvedCity),
        });

        if (postal.localities.length === 1) {
          setLocality(postal.localities[0].name);
        } else if (postal.localities.length > 1) {
          setLocality((prev) =>
            postal.localities.some((l) => l.name.toLowerCase() === prev.toLowerCase()) ? prev : ''
          );
        } else {
          setLocality('');
        }
      }

      // If COD is unavailable for this courier zone, automatically switch to Razorpay
      if (courier.serviceable && !courier.codAvailable && paymentMethod === 'COD') {
        setPaymentMethod('RAZORPAY');
      }
    };

    const cached = clientPinCache.get(cleanPin);
    if (cached) {
      applyLookupResults(cached.postal, cached.courier);
      setPinLookupLoading(false);
      return;
    }

    setPinLookupLoading(true);
    setPinError(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timer = setTimeout(async () => {
      try {
        const [postalRes, courierRes] = await Promise.all([
          fetch(`/api/v1/postal/pincode/${encodeURIComponent(cleanPin)}`, {
            signal: controller.signal,
            credentials: 'include',
          }),
          fetch(`/api/v1/shipping/pincode/${encodeURIComponent(cleanPin)}`, {
            signal: controller.signal,
            credentials: 'include',
          }),
        ]);

        if (!postalRes.ok || !courierRes.ok) {
          throw new Error('Lookup failed');
        }

        const postal = (await postalRes.json()) as PostalLookupResult;
        const courier = (await courierRes.json()) as CourierServiceabilityResult;

        if (!postal.apiUnavailable) {
          clientPinCache.set(cleanPin, { postal, courier });
        }

        applyLookupResults(postal, courier);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setManualFallbackMode(true);
        setPostalResult(null);
        setCourierResult(null);
        setPinError('Postal lookup is temporarily unavailable. You may select State and City manually.');
      } finally {
        if (abortControllerRef.current === controller) {
          setPinLookupLoading(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pincode]);

  // Live Address Combination Validation (prevents invalid State + City + PIN combinations)
  const addressComboError = useMemo(() => {
    const cleanPin = pincode.trim();
    if (cleanPin.length !== 6 || !isValidIndianPincodeFormat(cleanPin)) return null;
    if (pinLookupLoading) return null;
    if (postalResult && !postalResult.valid && !postalResult.apiUnavailable) return null;
    if (!stateName || !city) return null;

    const check = validateStateCityPincodeCombination({
      pincode: cleanPin,
      state: stateName,
      city,
      resolvedPostalState: postalResult?.state ?? null,
      resolvedPostalDistrict: postalResult?.district ?? null,
      resolvedLocalities: postalResult?.localities.map((l) => l.name) ?? [],
    });

    return check.valid ? null : check.reason || 'State, City, and PIN code do not match.';
  }, [pincode, stateName, city, postalResult, pinLookupLoading]);

  // Recompute server checkout quote whenever cart, valid serviceable PIN, state/city, or loyalty points change
  useEffect(() => {
    if (!cart || cart.items.length === 0) return;
    const loyaltyToUse = redeemPoints ? cart.maxRedeemablePoints : 0;
    const validPinReady =
      isValidIndianPincodeFormat(pincode) &&
      (!postalResult || postalResult.valid || postalResult.apiUnavailable) &&
      (!courierResult || courierResult.serviceable) &&
      !addressComboError;

    apiRequest<{ quote: CartSummary }>('/checkout/validate', {
      method: 'POST',
      body: JSON.stringify({
        ...(validPinReady ? { pincode, state: stateName || undefined, city: city || undefined } : {}),
        redeemLoyaltyPoints: loyaltyToUse,
      }),
    })
      .then((res) => {
        setQuote(res.quote);
      })
      .catch(() => {
        // Keep cart fallback summary
      });
  }, [cart, pincode, stateName, city, redeemPoints, postalResult, courierResult, addressComboError]);

  const activeSummary = quote || cart;

  const stateOptions = useMemo(
    () =>
      INDIA_STATES_AND_UTS.map((s) => ({
        value: s.name,
        label: s.name,
        subLabel: s.type,
      })),
    []
  );

  const cityOptions = useMemo(() => {
    if (!stateName) return [];
    const extraDistrict =
      postalResult?.state === stateName ? postalResult.city || postalResult.district || undefined : undefined;
    return getCitiesForState(stateName, extraDistrict).map((c) => ({
      value: c,
      label: c,
    }));
  }, [stateName, postalResult]);

  const localityOptions = useMemo(() => {
    const list: PostalLocalityOption[] = postalResult?.localities || [];
    return list.map((loc) => ({
      value: loc.name,
      label: loc.name,
      subLabel: [loc.branchType, loc.block].filter(Boolean).join(' · '),
    }));
  }, [postalResult]);

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    setAutoFilledFields((prev) => ({ ...prev, state: false }));
    const nextCities = getCitiesForState(nextState);
    if (city && !nextCities.some((c) => c.toLowerCase() === city.toLowerCase())) {
      setCity('');
      setAutoFilledFields((prev) => ({ ...prev, city: false }));
    }
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setAutoFilledFields((prev) => ({ ...prev, city: false }));
  };

  const canPlaceOrder =
    !submitting &&
    !pinLookupLoading &&
    isValidIndianPincodeFormat(pincode) &&
    !pinError &&
    !addressComboError &&
    (!postalResult || postalResult.valid || Boolean(postalResult.apiUnavailable)) &&
    (!courierResult || courierResult.serviceable) &&
    !(courierResult && !courierResult.codAvailable && paymentMethod === 'COD');

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();

    if (!isValidIndianPincodeFormat(pincode) || pinError) {
      notify('error', pinError || 'Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    if (postalResult && !postalResult.valid && !postalResult.apiUnavailable) {
      notify('error', postalResult.message || 'Unrecognized Indian PIN code.');
      return;
    }

    if (!stateName || !city) {
      notify('error', 'Please select your State and City.');
      return;
    }

    if (addressComboError) {
      notify('error', addressComboError);
      return;
    }

    if (localityOptions.length > 1 && !locality) {
      notify('error', 'Please select your Locality / Post Office from the dropdown.');
      return;
    }

    if (courierResult && !courierResult.serviceable) {
      notify('error', courierResult.message || 'Delivery is unavailable for this PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const loyaltyToUse = redeemPoints ? (activeSummary?.maxRedeemablePoints ?? 0) : 0;
      const orderRes = await apiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          line1,
          line2: [locality, landmark].filter(Boolean).join(', '),
          locality: locality || undefined,
          landmark: landmark || undefined,
          city,
          state: stateName,
          pincode,
          paymentMethod,
          redeemLoyaltyPoints: loyaltyToUse,
          notes,
          idempotencyKey,
        }),
      });

      const created = orderRes.order;

      if (paymentMethod === 'COD') {
        await refreshCart();
        notify('success', `Order ${created.orderNumber} confirmed via Cash on Delivery!`);
        navigate(`/track/${created.orderNumber}`);
        return;
      }

      const payRes = await apiRequest<{
        payment: { provider: string; razorpayOrderId: string; amountPaise: number };
      }>('/payments/create', {
        method: 'POST',
        body: JSON.stringify({ orderId: created.id }),
      });

      setPendingPayment({
        order: created,
        razorpayOrderId: payRes.payment.razorpayOrderId,
        amountPaise: payRes.payment.amountPaise,
        provider: payRes.payment.provider,
      });
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteMockPayment = async () => {
    if (!pendingPayment) return;
    setSubmitting(true);
    try {
      await apiRequest('/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderId: pendingPayment.order.id,
          razorpayOrderId: pendingPayment.razorpayOrderId,
          razorpayPaymentId: `pay_mock_${Date.now()}`,
          razorpaySignature: 'mock_verified_sig',
        }),
      });
      await refreshCart();
      notify('success', `Payment verified! Order ${pendingPayment.order.orderNumber} confirmed.`);
      navigate(`/track/${pendingPayment.order.orderNumber}`);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Payment verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-20 text-center flex flex-col items-center gap-4">
        <span className="material-symbols-outlined text-[48px] text-outline">shopping_bag</span>
        <h1 className="font-display text-3xl text-on-surface">Your Bag is Empty</h1>
        <p className="text-sm text-on-surface-variant">Add hand-knitted woolens before checking out.</p>
        <Link
          to="/shop"
          className="min-h-[48px] px-6 rounded-md bg-primary text-on-primary inline-flex items-center font-semibold text-sm"
        >
          Explore Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-10">
      <h1 className="font-display text-[32px] font-semibold text-on-surface mb-8">Secure Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Address & Payment */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-surface-warm p-5 sm:p-6 rounded-md border border-outline-variant flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-xl font-semibold text-on-surface">1. Delivery Details</h2>
              <span className="text-[11px] font-label text-on-surface-variant">
                Enter 6-digit PIN code for instant auto-fill
              </span>
            </div>

            {/* Contact Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-name" className="text-xs font-label font-semibold text-on-surface">
                  Full Name<span className="text-primary ml-0.5">*</span>
                </label>
                <input
                  id="checkout-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-phone" className="text-xs font-label font-semibold text-on-surface">
                  Mobile Number<span className="text-primary ml-0.5">*</span>
                </label>
                <input
                  id="checkout-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile Number (+91...)"
                  className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="checkout-email" className="text-xs font-label font-semibold text-on-surface">
                Email Address
              </label>
              <input
                id="checkout-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (for GST invoice & tracking updates)"
                className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
              />
            </div>

            {/* PIN CODE FIRST — triggers India Post lookup + Courier verification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-outline-variant/60">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="checkout-pincode" className="text-xs font-label font-semibold text-on-surface">
                    PIN Code<span className="text-primary ml-0.5">*</span>
                  </label>
                  {pinLookupLoading && (
                    <span className="text-[11px] font-medium text-primary flex items-center gap-1">
                      <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <span>Fetching location...</span>
                    </span>
                  )}
                  {!pinLookupLoading && postalResult?.found && (
                    <span className="text-[11px] font-medium text-success flex items-center gap-1">
                      <span className="material-symbols-outlined text-[13px]">location_on</span>
                      <span>Postal PIN verified</span>
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="checkout-pincode"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="e.g. 282010"
                    className={`w-full min-h-[48px] pl-3.5 pr-10 rounded-md bg-surface border text-sm tabular-nums font-medium ${
                      pinError ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
                    }`}
                  />
                  {pinLookupLoading ? (
                    <span
                      aria-label="Looking up PIN code"
                      className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin absolute right-3.5 top-1/2 -translate-y-1/2"
                    />
                  ) : postalResult?.found ? (
                    <span className="material-symbols-outlined text-[18px] text-success absolute right-3 top-1/2 -translate-y-1/2">
                      verified
                    </span>
                  ) : pinError ? (
                    <span className="material-symbols-outlined text-[18px] text-error absolute right-3 top-1/2 -translate-y-1/2">
                      error
                    </span>
                  ) : null}
                </div>
                {pinError && <p className="text-xs text-error font-medium">{pinError}</p>}
                {!pinError && manualFallbackMode && (
                  <p className="text-xs text-on-surface-variant">
                    Postal API unavailable — select State and City manually below.
                  </p>
                )}
              </div>

              {/* Locality / Post Office Searchable Dropdown (when localities exist) */}
              {localityOptions.length > 0 ? (
                <SearchableSelect
                  id="checkout-locality"
                  label={localityOptions.length > 1 ? 'Locality / Post Office' : 'Post Office Locality'}
                  value={locality}
                  options={localityOptions}
                  required={localityOptions.length > 1}
                  placeholder={
                    localityOptions.length > 1
                      ? `Select from ${localityOptions.length} localities...`
                      : 'Selected locality'
                  }
                  searchPlaceholder="Search locality or post office..."
                  badgeText={locality ? 'Selected' : null}
                  onChange={setLocality}
                />
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="checkout-locality-manual" className="text-xs font-label font-semibold text-on-surface">
                    Locality / Area (Optional)
                  </label>
                  <input
                    id="checkout-locality-manual"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Colony, Sector or Post Office"
                    className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
                  />
                </div>
              )}
            </div>

            {/* State & City Searchable Dropdowns (placed AFTER PIN code) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableSelect
                id="checkout-state"
                label="State / Union Territory"
                value={stateName}
                options={stateOptions}
                required
                placeholder="Select State or UT"
                searchPlaceholder="Search Indian state or UT..."
                badgeText={autoFilledFields.state ? 'Auto-filled' : null}
                error={addressComboError && !addressComboError.includes('is in') ? addressComboError : null}
                onChange={handleStateChange}
              />

              <SearchableSelect
                id="checkout-city"
                label="City / District"
                value={city}
                options={cityOptions}
                required
                disabled={!stateName}
                placeholder={stateName ? 'Select City or District' : 'Select State first'}
                searchPlaceholder="Search city or district..."
                emptyMessage={stateName ? 'No matching cities in this state.' : 'Select a state first.'}
                badgeText={autoFilledFields.city ? 'Auto-filled' : null}
                error={addressComboError && addressComboError.includes('is in') ? addressComboError : null}
                onChange={handleCityChange}
              />
            </div>

            {/* Manual Street & Landmark Entry */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="checkout-line1" className="text-xs font-label font-semibold text-on-surface">
                House / Flat No., Building, Street<span className="text-primary ml-0.5">*</span>
              </label>
              <input
                id="checkout-line1"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="e.g. 15/25 Soron Katra Road, Near Main Gate"
                className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-landmark" className="text-xs font-label font-semibold text-on-surface">
                  Landmark (Optional)
                </label>
                <input
                  id="checkout-landmark"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Opposite Kothi Meena Bazaar"
                  className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-notes" className="text-xs font-label font-semibold text-on-surface">
                  Delivery / Gift Note (Optional)
                </label>
                <input
                  id="checkout-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gift note or delivery instructions"
                  className="min-h-[48px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm"
                />
              </div>
            </div>

            {/* Separate Courier Serviceability Card (never hardcoded day estimates) */}
            {courierResult && !pinError && (
              <div
                className={`p-3.5 rounded-md border text-xs flex items-start gap-2.5 ${
                  courierResult.serviceable
                    ? 'bg-status-delivered-bg/60 border-success/30 text-on-status-delivered'
                    : 'bg-status-cancelled-bg border-error/30 text-on-status-cancelled'
                }`}
              >
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  {courierResult.serviceable ? 'local_shipping' : 'block'}
                </span>
                <div className="flex flex-col gap-0.5">
                  <div className="font-semibold">
                    {courierResult.serviceable
                      ? `Courier Deliverable (${courierResult.courierPartner})`
                      : 'Courier Delivery Unavailable'}
                  </div>
                  <div>{courierResult.message}</div>
                  {courierResult.estimatedDays && (
                    <div className="font-medium">Courier ETA: {courierResult.estimatedDays}</div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="bg-surface-warm p-5 sm:p-6 rounded-md border border-outline-variant flex flex-col gap-4">
            <h2 className="font-headline text-xl font-semibold text-on-surface">2. Payment Method</h2>
            <label
              className={`flex items-start gap-3 p-4 rounded-md border cursor-pointer bg-surface ${
                paymentMethod === 'RAZORPAY' ? 'border-primary' : 'border-outline-variant'
              }`}
            >
              <input
                type="radio"
                name="payMethod"
                checked={paymentMethod === 'RAZORPAY'}
                onChange={() => setPaymentMethod('RAZORPAY')}
                className="mt-1"
              />
              <div>
                <p className="font-title text-sm font-semibold text-on-surface">
                  Pay Online (UPI, Cards, NetBanking via Razorpay)
                </p>
                <p className="text-xs text-on-surface-variant">Instant server-verified confirmation &amp; GST invoice</p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-4 rounded-md border bg-surface ${
                courierResult && !courierResult.codAvailable
                  ? 'opacity-55 cursor-not-allowed border-outline-variant'
                  : paymentMethod === 'COD'
                    ? 'border-primary cursor-pointer'
                    : 'border-outline-variant cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name="payMethod"
                disabled={Boolean(courierResult && !courierResult.codAvailable)}
                checked={paymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
                className="mt-1"
              />
              <div>
                <p className="font-title text-sm font-semibold text-on-surface">Cash on Delivery (COD)</p>
                <p className="text-xs text-on-surface-variant">
                  {courierResult && !courierResult.codAvailable
                    ? 'Unavailable for this PIN code (Prepaid only)'
                    : 'Pay via cash or UPI at your doorstep across serviceable pincodes'}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Right: Server-Computed Order Summary */}
        <aside className="lg:col-span-5 bg-surface-warm p-5 sm:p-6 rounded-md border border-outline-variant flex flex-col gap-4 lg:sticky lg:top-24">
          <h2 className="font-headline text-xl font-semibold text-on-surface">Order Summary</h2>

          <div className="divide-y divide-outline-variant">
            {activeSummary?.items.map((item) => (
              <div key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-on-surface">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {item.colorName} · {item.size}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">₹{item.lineTotalInr.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>

          {user && (activeSummary?.availableLoyaltyPoints ?? 0) > 0 && (
            <label className="flex items-center justify-between p-3 rounded-sm bg-secondary-container border border-outline-variant text-xs cursor-pointer">
              <span>
                Redeem <strong>{activeSummary?.maxRedeemablePoints}</strong> Wool Loyalty Points (-₹
                {activeSummary?.maxRedeemablePoints})
              </span>
              <input type="checkbox" checked={redeemPoints} onChange={(e) => setRedeemPoints(e.target.checked)} />
            </label>
          )}

          {activeSummary && (
            <div className="border-t border-outline-variant pt-4 flex flex-col gap-2 text-sm">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{activeSummary.subtotalInr.toLocaleString('en-IN')}</span>
              </div>
              {activeSummary.discountInr > 0 && (
                <div className="flex justify-between text-success">
                  <span>Coupon ({activeSummary.couponCode})</span>
                  <span className="tabular-nums">-₹{activeSummary.discountInr.toLocaleString('en-IN')}</span>
                </div>
              )}
              {activeSummary.loyaltyDiscountInr > 0 && (
                <div className="flex justify-between text-success">
                  <span>Loyalty Points Redeemed</span>
                  <span className="tabular-nums">-₹{activeSummary.loyaltyDiscountInr.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-on-surface-variant">
                <span>GST (Server Computed)</span>
                <span className="tabular-nums">₹{activeSummary.gstInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {activeSummary.shippingInr === 0 ? 'FREE' : `₹${activeSummary.shippingInr.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-outline-variant font-title text-lg font-semibold text-primary">
                <span>Grand Total</span>
                <span className="tabular-nums">₹{activeSummary.grandTotalInr.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!canPlaceOrder}
            className="w-full min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting
              ? 'Processing on Server...'
              : courierResult && !courierResult.serviceable
                ? 'Delivery Unavailable for PIN Code'
                : paymentMethod === 'COD'
                  ? 'Confirm Cash on Delivery Order'
                  : 'Continue to Razorpay Payment'}
          </button>
        </aside>
      </form>

      {/* Mock / Test Razorpay Payment Modal */}
      {pendingPayment && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface rounded-md max-w-md w-full p-6 border border-outline-variant shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div>
                <span className="text-xs font-semibold text-primary">Eloura Checkout</span>
                <h3 className="font-headline text-xl font-semibold">Razorpay Verified Payment</h3>
              </div>
              <span className="font-mono text-sm font-semibold text-primary tabular-nums">
                ₹{(pendingPayment.amountPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="text-xs text-on-surface-variant bg-surface-warm p-3 rounded-sm border border-outline-variant flex flex-col gap-1">
              <span>
                Order: <strong>{pendingPayment.order.orderNumber}</strong>
              </span>
              <span>
                Gateway Order ID: <code className="font-mono">{pendingPayment.razorpayOrderId}</code>
              </span>
              <span>Mode: {pendingPayment.provider === 'razorpay_live' ? 'Live Razorpay' : 'Test / Mock Gateway'}</span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCompleteMockPayment()}
              className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              {submitting ? 'Verifying Signature...' : 'Complete Payment (UPI / Card)'}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/track/${pendingPayment.order.orderNumber}`)}
              className="text-xs text-on-surface-variant hover:underline cursor-pointer"
            >
              Pay later / View order status
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
