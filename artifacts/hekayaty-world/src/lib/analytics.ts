/**
 * Optional Google Analytics 4 (GA4) integration helper.
 * Strictly dormant until VITE_GA_MEASUREMENT_ID is configured in environment variables.
 */

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    __hekayatyGaInitialized?: boolean;
  }
}

export function getGaMeasurementId(): string {
  const id = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID;
  return typeof id === 'string' ? id.trim() : '';
}

export function initGa4(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const measurementId = getGaMeasurementId();
  if (!measurementId) return false;
  if (window.__hekayatyGaInitialized) return true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: any[]) {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    anonymize_ip: true,
  });

  if (!document.querySelector('script[data-hekayaty-ga4="true"]')) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.setAttribute('data-hekayaty-ga4', 'true');
    document.head.appendChild(script);
  }

  window.__hekayatyGaInitialized = true;
  return true;
}

export function trackSeoPageView(path: string, title: string, lang: 'ar' | 'en') {
  if (!initGa4() || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_title: title,
    page_language: lang,
  });
}

export function trackBookPageVisit(contentType: 'story' | 'comic' | 'series', id: string, title: string) {
  if (!initGa4() || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'view_literary_work', {
    content_type: contentType,
    item_id: id,
    item_name: title,
  });
}

export function trackWriterProfileVisit(role: string, username: string, displayName: string) {
  if (!initGa4() || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'view_creator_profile', {
    creator_role: role,
    username,
    display_name: displayName,
  });
}

export function trackRegistrationConversion(role: string) {
  if (!initGa4() || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', 'sign_up', {
    method: 'email',
    account_role: role,
  });
}
