import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingAdvisor } from './components/FloatingAdvisor';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { SubPageViews } from './components/SubPageViews';
import { ThankYouView } from './components/ThankYouView';
import { DEFAULT_BLOG_POSTS, DEFAULT_NAV_ITEMS, DEFAULT_SITE_CONFIG } from './data/defaults';
import {
  subscribeBlogPosts,
  subscribeNavItems,
  subscribeSiteConfig,
} from './lib/firestoreService';
import { BlogPost, NavMenuItem, SiteConfig, ThankYouSubmission } from './types';

const LAST_SUBMISSION_STORAGE_KEY = 'sbn_last_submission';

function checkIsAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#admin' || window.location.pathname === '/admin';
}

function checkIsThankYouRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname === '/thank-you' || window.location.hash === '#thank-you';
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

export default function App() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [navItems, setNavItems] = useState<NavMenuItem[]>(DEFAULT_NAV_ITEMS);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(DEFAULT_BLOG_POSTS);

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminRoute);
  const [activeSlug, setActiveSlug] = useState<string>(() =>
    checkIsThankYouRoute() ? 'thank-you' : 'home'
  );
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [externalTrackerCode, setExternalTrackerCode] = useState<string | null>(null);
  const [thankYouSubmission, setThankYouSubmission] = useState<ThankYouSubmission | null>(
    readStoredSubmission
  );

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(checkIsAdminRoute());
      if (checkIsThankYouRoute()) {
        setActiveSlug('thank-you');
      } else if (window.location.pathname === '/') {
        setActiveSlug((prev) => (prev === 'thank-you' ? 'home' : prev));
      }
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    const u1 = subscribeSiteConfig(setConfig);
    const u2 = subscribeNavItems(false, setNavItems);
    const u3 = subscribeBlogPosts(false, setBlogPosts);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  // Dynamically sync browser favicon with CMS faviconUrl
  useEffect(() => {
    if (!config.faviconUrl) return;
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (link) {
      link.href = config.faviconUrl;
    }
  }, [config.faviconUrl]);

  const handleNavigate = (slug: string) => {
    setSelectedPost(null);
    setActiveSlug(slug);
    if (slug !== 'thank-you' && typeof window !== 'undefined' && window.location.pathname === '/thank-you') {
      window.history.pushState({}, '', '/');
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

  const handleJumpToSection = (sectionId: string) => {
    if (typeof window !== 'undefined' && window.location.pathname === '/thank-you') {
      window.history.pushState({}, '', '/');
    }
    if (activeSlug !== 'home') {
      setSelectedPost(null);
      setActiveSlug('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectPost = (post: BlogPost) => {
    setActiveSlug('guides');
    setSelectedPost(post);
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
            onJumpToSection={handleJumpToSection}
          />

          <main className="flex-1">
            {activeSlug === 'home' ? (
              <HomeView
                config={config}
                blogPosts={blogPosts}
                externalTrackerCode={externalTrackerCode}
                onNavigate={handleNavigate}
                onSelectPost={handleSelectPost}
                onSubmissionSuccess={handleSubmissionSuccess}
              />
            ) : activeSlug === 'thank-you' ? (
              <ThankYouView
                config={config}
                submission={thankYouSubmission}
                onTrackCode={(code) => {
                  setExternalTrackerCode(code);
                  handleJumpToSection('tracker');
                }}
                onBackHome={() => handleNavigate('home')}
              />
            ) : (
              <SubPageViews
                slug={activeSlug}
                config={config}
                navItems={navItems}
                blogPosts={blogPosts}
                selectedPost={selectedPost}
                onSelectPost={setSelectedPost}
                onNavigate={handleNavigate}
                onSubmissionSuccess={handleSubmissionSuccess}
              />
            )}
          </main>

          <Footer
            config={config}
            navItems={navItems}
            onNavigate={handleNavigate}
            onJumpToSection={handleJumpToSection}
          />

          <FloatingAdvisor
            config={config}
            onTrackCode={(code) => {
              setExternalTrackerCode(code);
              handleJumpToSection('tracker');
            }}
            onSubmissionSuccess={handleSubmissionSuccess}
          />
        </div>
      )}
    </ErrorBoundary>
  );
}
