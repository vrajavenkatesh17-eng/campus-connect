import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSettings } from '../../hooks/useAppSettings';

export default function AppFooter() {
  const { collegeAddress } = useAppSettings();

  return (
    <footer className="bg-surface border-t border-line py-10 mt-auto select-none transition-colors duration-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Main Footer Row */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* Institutional Brand */}
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-white dark:bg-surface-2 p-1 border border-line shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src="/brand/fxec-logo.png"
                alt="Francis Xavier Engineering College Logo"
                className="w-full h-full object-contain"
                width="48"
                height="48"
              />
            </div>
            <div className="flex flex-col space-y-0.5">
              <span className="font-serif font-bold text-base text-ink leading-tight">
                Francis Xavier Engineering College
              </span>
              <p className="text-xs text-muted max-w-lg leading-relaxed">
                {collegeAddress}
              </p>
            </div>
          </div>

          {/* S-L.7 Required Links: Events, Gallery, Verify, Privacy, Terms, Contact */}
          <nav
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted"
            aria-label="Footer Navigation"
          >
            <Link to="/events" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Events
            </Link>
            <Link to="/gallery" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Gallery
            </Link>
            <Link to="/verify" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Verify
            </Link>
            <Link to="/privacy" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Terms
            </Link>
            <Link to="/contact" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
              Contact
            </Link>
          </nav>
        </div>

        {/* Bottom Credits & Copyright */}
        <div className="pt-4 border-t border-line/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted">
          <p>© {new Date().getFullYear()} Francis Xavier Engineering College. All rights reserved.</p>
          <p className="text-xs text-muted">
            Designed & built by <span className="font-semibold text-ink">Krish & Ihsan</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
