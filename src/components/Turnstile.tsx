import { useEffect, useRef } from 'react';

declare global {
  interface Window { turnstile?: any }
}

/** Widget anti-robô Cloudflare Turnstile (só aparece se VITE_TURNSTILE_SITE_KEY estiver configurada). */
export default function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let widgetId: any;
    const render = () => {
      if (!ref.current || !window.turnstile) return;
      widgetId = window.turnstile.render(ref.current, { sitekey: siteKey, theme: 'dark', language: 'pt-br', callback: onToken, 'expired-callback': () => onToken('') });
    };
    if (window.turnstile) render();
    else {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = render;
      document.head.appendChild(s);
    }
    return () => { try { if (widgetId) window.turnstile?.remove(widgetId); } catch { /* ignora */ } };
  }, [siteKey]);
  return <div ref={ref} className="min-h-[65px]" />;
}
