import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_HEADER_LOGO, MENU_LINKS } from '../data/defaults';
import { SiteConfig } from '../types';

interface HeaderProps {
  config: SiteConfig;
  activeSlug: string;
  onNavigate: (slug: string, options?: { topic?: string }) => void;
}

export function Header({ config, activeSlug, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (slug: string) => {
    setMobileOpen(false);
    onNavigate(slug);
  };

  return (
    <header className="sticky top-0 z-40 h-20 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-[1400px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="flex items-center shrink-0 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F65ED] rounded py-1"
          aria-label="SimplyBizNest Home"
        >
          <img
            src={config.headerLogoUrl || DEFAULT_HEADER_LOGO}
            alt="SimplyBizNest"
            referrerPolicy="no-referrer"
            className="h-14 sm:h-16 w-auto max-w-[190px] object-contain"
          />
        </a>

        {/* Zone 2: Clean Single-Line Navigation */}
        <nav
          className="hidden xl:flex items-center gap-5"
          aria-label="Primary Navigation"
        >
          {MENU_LINKS.map((link) => {
            const isActive = activeSlug === link.slug;
            return (
              <a
                key={link.id}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.slug);
                }}
                className={`text-[13px] whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'text-[#0C1A38] border-[#1F65ED] font-bold'
                    : 'text-[#475569] border-transparent hover:text-[#0C1A38] hover:border-[#1F65ED]/40 font-medium'
                }`}
              >
                {link.title}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA + Mobile/Tablet Drawer Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('contact')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            Get Free Advice
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E2E8F0] text-[#0C1A38] hover:bg-[#F8FAFC]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile / Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="xl:hidden bg-white border-b border-[#E2E8F0] px-4 py-4 shadow-lg">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            {MENU_LINKS.map((link) => {
              const isActive = activeSlug === link.slug;
              return (
                <a
                  key={link.id}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick(link.slug);
                  }}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-[#F8FAFC] text-[#0C1A38] font-bold'
                      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0C1A38] font-medium'
                  }`}
                >
                  {link.title}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => handleLinkClick('contact')}
              className="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#1F65ED] hover:bg-[#1750c4] text-white text-sm font-bold"
            >
              Get Free Advice
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
