import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onTokenChange: (token: string) => void;
  onConfigLoaded?: (enabled: boolean) => void;
  resetTrigger?: number;
}

export function TurnstileWidget({ onTokenChange, onConfigLoaded, resetTrigger = 0 }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [config, setConfig] = useState<{ turnstileEnabled: boolean; turnstileSiteKey: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<{ turnstileEnabled: boolean; turnstileSiteKey: string | null }>('/auth/security-config')
      .then((res) => {
        if (!active) return;
        setConfig(res);
        onConfigLoaded?.(res.turnstileEnabled);
      })
      .catch(() => {
        if (!active) return;
        setConfig({ turnstileEnabled: false, turnstileSiteKey: null });
        onConfigLoaded?.(false);
      });
    return () => {
      active = false;
    };
  }, [onConfigLoaded]);

  useEffect(() => {
    if (!config?.turnstileEnabled || !config.turnstileSiteKey) return;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: config.turnstileSiteKey!,
        theme: 'light',
        callback: (token) => onTokenChange(token),
        'expired-callback': () => onTokenChange(''),
        'error-callback': () => onTokenChange(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector('script[data-cf-turnstile="true"]') as HTMLScriptElement | null;
      if (existingScript) {
        existingScript.addEventListener('load', renderWidget, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.cfTurnstile = 'true';
        script.addEventListener('load', renderWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [config, onTokenChange]);

  useEffect(() => {
    if (resetTrigger > 0 && widgetIdRef.current && window.turnstile) {
      onTokenChange('');
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, [resetTrigger, onTokenChange]);

  if (!config) return null;

  if (config.turnstileEnabled && config.turnstileSiteKey) {
    return (
      <div className="flex flex-col gap-1.5">
        <div ref={containerRef} className="min-h-[65px] flex items-center" />
      </div>
    );
  }

  return (
    <div className="px-3 py-2.5 rounded-sm bg-surface border border-outline-variant flex items-center gap-2.5 text-[11px] text-on-surface-variant">
      <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
        shield
      </span>
      <div>
        <span className="font-semibold text-on-surface">Cloudflare Turnstile Ready:</span> Add{' '}
        <code className="font-mono text-[10px]">TURNSTILE_SITE_KEY</code> &amp;{' '}
        <code className="font-mono text-[10px]">TURNSTILE_SECRET_KEY</code> to environment to activate live verification.
      </div>
    </div>
  );
}
