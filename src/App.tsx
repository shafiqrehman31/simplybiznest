import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingAdvisor } from './components/FloatingAdvisor';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { SubPageViews } from './components/SubPageViews';
import { ThankYouView } from './components/ThankYouView';
import { DEFAULT_BLOG_POSTS, DEFAULT_SITE_CONFIG, SITE_ROUTES } from './data/defaults';
import { subscribeSiteConfig } from './lib/firestoreService';
import { captureAttributionParams } from './lib/tracking';
import { BlogPost, SiteConfig, ThankYouSubmission } from './types';

const LAST_SUBMISSION_STORAGE_KEY = 'sbn_last_submission';

const LEGACY_REDIRECTS: Record<string, string> = {
  '/pricing': 'home',
  '/pricing/': 'home',
  '/free-zones': 'free-zone-vs-mainland',
  '/free-zones/': 'free-zone-vs-mainland',
  '/mainland': 'free-zone-vs-mainland',
  '/mainland/': 'free-zone-vs-mainland',
  '/banking': 'banking-guidance',
  '/banking/': 'banking-guidance',
};

const PATH_TO_SLUG: Record<string, string> = {
  '/': 'home',
  '/free-zone-vs-mainland': 'free-zone-vs-mainland',
  '/business-consultancy-services': 'business-consultancy-services',
  '/tax-advisory': 'tax-advisory',
  '/banking-guidance': 'banking-guidance',
  '/guides': 'guides',
  '/about': 'about',
  '/contact': 'contact',
  '/thank-you': 'thank-you',
  '/privacy-policy': 'legal-privacy',
  '/terms-of-service': 'legal-terms',
  '/refund-policy': 'legal-refund',
  '/disclaimer': 'legal-disclaimer',
};

const SLUG_TO_PATH: Record<string, string> = {
  home: '/',
  'free-zone-vs-mainland': '/free-zone-vs-mainland',
  'business-consultancy-services': '/business-consultancy-services',
  'tax-advisory': '/tax-advisory',
  'banking-guidance': '/banking-guidance',
  guides: '/guides',
  about: '/about',
  contact: '/contact',
  'thank-you': '/thank-you',
  'legal-privacy': '/privacy-policy',
  'legal-terms': '/terms-of-service',
  'legal-refund': '/refund-policy',
  'legal-disclaimer': '/disclaimer',
};

function checkIsAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#admin' || window.location.pathname === '/admin';
}

function resolveSlugFromLocation(): string {
  if (typeof window === 'undefined') return 'home';
  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';

  if (LEGACY_REDIRECTS[rawPath]) {
    const targetSlug = LEGACY_REDIRECTS[rawPath];
    window.history.replaceState({}, '', SLUG_TO_PATH[targetSlug] || '/');
    return targetSlug;
  }

  if (window.location.hash === '#thank-you') {
    return 'thank-you';
  }

  return PATH_TO_SLUG[rawPath] || 'home';
}

function readStoredSubmission(): ThankYouSubmission | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_SUBMISSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ThankYouSubmission) : null;
  } catch {
    return null;
  }
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}='${key}']`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export default function App() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminRoute);
  const [activeSlug, setActiveSlug] = useState<string>(resolveSlugFromLocation);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [contactTopic, setContactTopic] = useState<string | undefined>(undefined);
  const [thankYouSubmission, setThankYouSubmission] = useState<ThankYouSubmission | null>(
    readStoredSubmission
  );

  useEffect(() => {
    captureAttributionParams();
    const syncRoute = () => {
      setIsAdminRoute(checkIsAdminRoute());
      setSelectedPost(null);
      setActiveSlug(resolveSlugFromLocation());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeSiteConfig(setConfig);
    return () => unsubscribe();
  }, []);

  // Sync favicon with configured logo icon
  useEffect(() => {
    if (!config.faviconUrl) return;
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (link) {
      link.href = config.faviconUrl;
    }
  }, [config.faviconUrl]);

  // Sync per-page SEO title, description, OG tags, and robots noindex on /thank-you
  useEffect(() => {
    const meta = SITE_ROUTES[activeSlug] || SITE_ROUTES.home;
    const pageTitle = selectedPost
      ? `${selectedPost.title} | SimplyBizNest`
      : activeSlug === 'legal-privacy'
        ? 'Privacy Policy | SimplyBizNest'
        : activeSlug === 'legal-terms'
          ? 'Terms of Service | SimplyBizNest'
          : activeSlug === 'legal-refund'
            ? 'Refund Policy | SimplyBizNest'
            : activeSlug === 'legal-disclaimer'
              ? 'Legal Disclaimer | SimplyBizNest'
              : meta.title;
    const pageDescription = selectedPost ? selectedPost.excerpt : meta.description;

    document.title = pageTitle;
    upsertMetaTag('name', 'description', pageDescription);
    upsertMetaTag('property', 'og:title', pageTitle);
    upsertMetaTag('property', 'og:description', pageDescription);

    const existingRobots = document.querySelector<HTMLMetaElement>("meta[name='robots']");
    if (meta.noindex) {
      upsertMetaTag('name', 'robots', 'noindex, nofollow');
    } else if (existingRobots) {
      existingRobots.remove();
    }
  }, [activeSlug, selectedPost]);

  const handleNavigate = (slug: string, options?: { topic?: string }) => {
    setSelectedPost(null);
    setContactTopic(options?.topic);
    setActiveSlug(slug);
    const nextPath = SLUG_TO_PATH[slug] || '/';
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmissionSuccess = (submission: ThankYouSubmission) => {
    setThankYouSubmission(submission);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(LAST_SUBMISSION_STORAGE_KEY, JSON.stringify(submission));
      } catch {
        // ignore storage quota errors
      }
      if (window.location.pathname !== '/thank-you') {
        window.history.pushState({}, '', '/thank-you');
      }
    }
    setSelectedPost(null);
    setActiveSlug('thank-you');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = () => {
    window.history.pushState({}, '', '/');
    window.location.hash = '';
    setIsAdminRoute(false);
    setActiveSlug('home');
  };

  return (
    <ErrorBoundary>
      {isAdminRoute ? (
        <AdminDashboard config={config} onExitAdmin={handleExitAdmin} />
      ) : (
        <div className="min-h-screen flex flex-col bg-white text-[#1E293B]">
          <Header
            config={config}
            activeSlug={activeSlug}
            onNavigate={handleNavigate}
          />

          <main className="flex-1">
            {activeSlug === 'home' ? (
              <HomeView
                config={config}
                onNavigate={handleNavigate}
              />
            ) : activeSlug === 'thank-you' ? (
              <ThankYouView
                config={config}
                submission={thankYouSubmission}
                onBackHome={() => handleNavigate('home')}
              />
            ) : (
              <SubPageViews
                slug={activeSlug}
                config={config}
                blogPosts={DEFAULT_BLOG_POSTS}
                selectedPost={selectedPost}
                initialTopic={contactTopic}
                onSelectPost={setSelectedPost}
                onNavigate={handleNavigate}
                onSubmissionSuccess={handleSubmissionSuccess}
              />
            )}
          </main>

          <Footer
            config={config}
            onNavigate={handleNavigate}
          />

          <FloatingAdvisor
            config={config}
            onNavigate={handleNavigate}
          />
        </div>
      )}
    </ErrorBoundary>
  );
}
