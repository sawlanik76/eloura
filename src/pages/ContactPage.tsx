import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function ContactPage() {
  const { notify } = useStore();
  const [tab, setTab] = useState<'contact' | 'custom'>('contact');
  const [submitting, setSubmitting] = useState(false);

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const [customForm, setCustomForm] = useState({
    name: '',
    email: '',
    phone: '',
    garmentType: 'Cable-Knit Sweater',
    measurements: '',
    message: '',
  });

  const submitContact = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      notify('success', res.message);
      setContactForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitCustom = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/custom-order-inquiry', {
        method: 'POST',
        body: JSON.stringify(customForm),
      });
      notify('success', res.message);
      setCustomForm({ name: '', email: '', phone: '', garmentType: 'Cable-Knit Sweater', measurements: '', message: '' });
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
            alt="Eloura — Made by Mother logo"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border border-outline-variant"
          />
          <div>
            <span className="text-xs font-semibold text-primary block">Eloura — Made by Mother</span>
            <h1 className="font-display text-[32px] leading-tight font-semibold text-on-surface">Contact Our Studio</h1>
          </div>
        </div>
        <p className="text-sm text-on-surface-variant leading-relaxed">
          Need sizing guidance for kids or adults, bespoke handmade sweaters, or enrollment details for our Hand-Knitting Learning Academy? Reach our Agra studio directly.
        </p>
        <div className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-3 text-sm">
          <div>
            <strong className="text-primary block text-xs uppercase">Eloura Studio &amp; Learning Academy</strong>
            <span>15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, Uttar Pradesh 282010, India</span>
          </div>
          <div>
            <strong className="text-primary block text-xs uppercase">Phone &amp; WhatsApp Stylist</strong>
            <span className="tabular-nums">+91 98765 43210 (Mon–Sat, 10 AM – 7 PM IST)</span>
          </div>
          <div>
            <strong className="text-primary block text-xs uppercase">Official Social Handle</strong>
            <span>@eloura (Instagram · Facebook · WhatsApp Business)</span>
          </div>
          <div>
            <strong className="text-primary block text-xs uppercase">Email Desk</strong>
            <span>care@eloura.in</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-surface-warm p-6 sm:p-8 rounded-md border border-outline-variant flex flex-col gap-5">
        <div className="flex gap-2 border-b border-outline-variant pb-3">
          <button
            type="button"
            onClick={() => setTab('contact')}
            className={`min-h-[42px] px-4 rounded-md text-xs font-semibold ${tab === 'contact' ? 'bg-primary text-on-primary' : 'bg-surface border border-outline-variant'}`}
          >
            General Inquiry
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`min-h-[42px] px-4 rounded-md text-xs font-semibold ${tab === 'custom' ? 'bg-primary text-on-primary' : 'bg-surface border border-outline-variant'}`}
          >
            Custom Made-to-Measure Order
          </button>
        </div>

        {tab === 'contact' ? (
          <form onSubmit={submitContact} className="flex flex-col gap-3">
            <input required placeholder="Full Name" value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required type="email" placeholder="Email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
              <input required placeholder="Mobile (+91...)" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            </div>
            <input required placeholder="Subject" value={contactForm.subject} onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <textarea required rows={4} placeholder="How can we help?" value={contactForm.message} onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })} className="p-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <button type="submit" disabled={submitting} className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold">
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitCustom} className="flex flex-col gap-3">
            <input required placeholder="Full Name" value={customForm.name} onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required type="email" placeholder="Email" value={customForm.email} onChange={(e) => setCustomForm({ ...customForm, email: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
              <input required placeholder="WhatsApp Number" value={customForm.phone} onChange={(e) => setCustomForm({ ...customForm, phone: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            </div>
            <select value={customForm.garmentType} onChange={(e) => setCustomForm({ ...customForm, garmentType: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm">
              <option>Cable-Knit Sweater</option>
              <option>Button Merino Cardigan</option>
              <option>Nehru Tweed Jacket</option>
              <option>Bridal Trousseau Pashmina Shawl</option>
            </select>
            <input required placeholder="Chest / Length / Sleeve measurements (inches)" value={customForm.measurements} onChange={(e) => setCustomForm({ ...customForm, measurements: e.target.value })} className="min-h-[46px] px-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <textarea required rows={3} placeholder="Preferred colour, wool weight, and occasion date" value={customForm.message} onChange={(e) => setCustomForm({ ...customForm, message: e.target.value })} className="p-3.5 rounded-md bg-surface border border-outline-variant text-sm" />
            <button type="submit" disabled={submitting} className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold">
              {submitting ? 'Submitting...' : 'Request Bespoke Quote'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
