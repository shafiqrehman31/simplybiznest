const ATTRIBUTION_KEYS = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign'] as const;

export interface LeadAttribution {
  landingUrl: string;
  referrer: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  gclid: string;
}

export function captureAttributionParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    for (const key of ATTRIBUTION_KEYS) {
      const value = params.get(key);
      if (value) {
        window.sessionStorage.setItem(`crm_${key}`, value.slice(0, 200));
      }
    }
  } catch {
    // Ignore storage access errors (e.g., restricted browser contexts)
  }
}

export function getLeadAttribution(): LeadAttribution {
  if (typeof window === 'undefined') {
    return {
      landingUrl: '',
      referrer: 'Direct',
      utm_source: '',
      utm_medium: '',
      utm_campaign: '',
      gclid: '',
    };
  }

  captureAttributionParams();

  const readKey = (key: (typeof ATTRIBUTION_KEYS)[number]): string => {
    try {
      return window.sessionStorage.getItem(`crm_${key}`) || '';
    } catch {
      return '';
    }
  };

  return {
    landingUrl: window.location.href.slice(0, 500),
    referrer: (document.referrer || 'Direct').slice(0, 500),
    utm_source: readKey('utm_source'),
    utm_medium: readKey('utm_medium'),
    utm_campaign: readKey('utm_campaign'),
    gclid: readKey('gclid'),
  };
}
