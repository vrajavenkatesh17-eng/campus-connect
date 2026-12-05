/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Architected & Patented by Krish & Ihsan. All Rights Reserved.
 * Patent Reference: KRISH-IHSAN-FXEC-PATENT-2026-CC
 *
 * PageHeader: Consistent standard heading block with title, subtitle, and action buttons.
 */

import React from 'react';
import PageTitle from '../motion/PageTitle';

export default function PageHeader({
  title,
  subtitle,
  actions,
  badge,
  variant = 'app',
  className = '',
  ...props
}) {
  if (!title && !subtitle && !actions && !badge) return null;

  return (
    <div
      className={`mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${className}`}
      {...props}
    >
      <div className="min-w-0 space-y-2">
        {badge && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-primary text-xs font-semibold uppercase tracking-wider select-none">
            {badge}
          </div>
        )}
        {title ? (
          <PageTitle
            title={title}
            subtitle={subtitle}
            variant={variant}
            className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight leading-[1.25] text-ink min-w-0"
            subtitleClassName="text-sm text-muted mt-2 leading-relaxed"
          />
        ) : (
          subtitle && (
            <p className="text-sm text-muted mt-2 leading-relaxed">{subtitle}</p>
          )
        )}
      </div>
      {actions && (
        <div className="w-full sm:w-auto flex items-center gap-3 flex-wrap min-w-0">
          {actions}
        </div>
      )}
    </div>
  );
}
