import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function OfferPopups() {
  const { offers, activePopup, closePopup, applyCoupon, notify } = useStore();
  const [contact, setContact] = useState('');
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!activePopup || !offers) return null;

  const offer = activePopup === 'welcome' ? offers.welcomeOffer : offers.exitIntent;
  if (!offer) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ couponCode: string; message: string }>('/leads', {
        method: 'POST',
        body: JSON.stringify({
          contact: contact.trim(),
          source: activePopup === 'welcome' ? 'welcome_popup' : 'exit_intent',
        }),
      });
      setIssuedCode(res.couponCode);
      notify('success', res.message);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to claim offer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/55" role="dialog" aria-modal="true" aria-labelledby="offer-popup-title">
      <div className="w-full max-w-md bg-surface rounded-md p-8 border border-outline-variant shadow-xl flex flex-col gap-4 relative">
        <button
          type="button"
          onClick={() => {
            setIssuedCode(null);
            closePopup();
          }}
          aria-label="Close offer popup"
          className="absolute top-3 right-3 inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface-variant hover:bg-surface-warm"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {offer.badgeText && (
          <span className="self-start inline-flex items-center px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-semibold">
            {offer.badgeText}
          </span>
        )}
        <h2 id="offer-popup-title" className="font-headline text-[28px] leading-tight font-semibold text-on-surface text-balance">
          {offer.title}
        </h2>
        <p className="font-body text-[14px] text-on-surface-variant">{offer.subtitle}</p>

        {issuedCode ? (
          <div className="bg-surface-warm border border-outline-variant rounded-md p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-surface-variant">Your Instant Code</span>
              <span className="font-mono text-base font-semibold text-primary">{issuedCode}</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await applyCoupon(issuedCode);
                setIssuedCode(null);
                closePopup();
              }}
              className="w-full min-h-[48px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-sm font-semibold"
            >
              Apply {issuedCode} to My Bag
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or WhatsApp (+91...)"
              className="w-full min-h-[48px] px-4 py-3 rounded-md bg-surface-warm text-on-surface placeholder:text-outline border border-outline-variant focus:border-primary text-[14px]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? 'Claiming...' : offer.ctaText}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
