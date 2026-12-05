/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Architected & Patented by Krish & Ihsan. All Rights Reserved.
 *
 * AppSegmented: Responsive Design System Segmented Control Wrapper
 * - Measures item labels vs available container width via ResizeObserver.
 * - Uses RubberSegment when all items fit cleanly without clipping/overlap.
 * - When items do not fit:
 *   (a) > 3 items (or >= 480px): horizontally scrollable chip row with scroll-snap,
 *       edge fades, white-space: nowrap, 44px min height, and auto scroll-into-view.
 *   (b) <= 3 items & viewport < 480px: switches to AppSelect dropdown.
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import RubberSegment from '../ui/RubberSegment/RubberSegment';
import AppSelect from './AppSelect';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function AppSegmented({
  items = [],
  options = [],
  value,
  defaultValue,
  onChange,
  size = 'md',
  radius = 12,
  inset = 3,
  equalSlots = true,
  disabled = false,
  className = '',
  'aria-label': ariaLabel = 'Segmented options',
  ...props
}) {
  const resolvedItems = useMemo(() => {
    const raw = items && items.length > 0 ? items : options;
    return (raw || []).map((item) =>
      typeof item === 'string' ? { value: item, label: item } : item
    );
  }, [items, options]);

  const [innerValue, setInnerValue] = useState(defaultValue ?? resolvedItems[0]?.value);
  const activeValue = value !== undefined ? value : innerValue;
  const activeIndex = Math.max(
    0,
    resolvedItems.findIndex((it) => it.value === activeValue)
  );

  // 'rubber-equal' | 'rubber-auto' | 'scroll' | 'select'
  const [layoutMode, setLayoutMode] = useState('rubber-equal');
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });

  const containerRef = useRef(null);
  const measureRowRef = useRef(null);
  const measureItemRefs = useRef([]);
  const scrollRowRef = useRef(null);
  const chipRefs = useRef([]);

  const handleSelectValue = useCallback(
    (nextVal, idx) => {
      if (disabled) return;
      if (value === undefined) setInnerValue(nextVal);
      const resolvedIdx =
        typeof idx === 'number'
          ? idx
          : Math.max(
              0,
              resolvedItems.findIndex((it) => it.value === nextVal)
            );
      onChange?.(nextVal, resolvedIdx);
    },
    [disabled, onChange, resolvedItems, value]
  );

  const updateScrollEdges = useCallback(() => {
    const el = scrollRowRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  const recomputeLayout = useCallback(() => {
    const container = containerRef.current;
    const measureRow = measureRowRef.current;
    if (!container || !measureRow || resolvedItems.length === 0) return;

    const parentEl = container.parentElement;
    // Measure max available space inside parent bounded strictly by viewport width
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const maxViewportAvail = Math.max(200, viewportWidth - 32);
    const parentWidth = parentEl ? Math.min(parentEl.clientWidth, maxViewportAvail) : maxViewportAvail;
    const containerWidth = Math.min(container.clientWidth || parentWidth, maxViewportAvail);
    const availableWidth = Math.min(containerWidth, parentWidth, maxViewportAvail);

    const itemWidths = resolvedItems.map((_, idx) => {
      const node = measureItemRefs.current[idx];
      return node ? Math.ceil(node.getBoundingClientRect().width) : 0;
    });

    const maxSlotWidth = Math.max(0, ...itemWidths);
    const trackChrome = inset * 2 + 8;
    const equalNeededWidth = maxSlotWidth * resolvedItems.length + trackChrome;
    const autoNeededWidth =
      itemWidths.reduce((sum, w) => sum + w, 0) + trackChrome;

    if (equalSlots && equalNeededWidth <= availableWidth) {
      setLayoutMode('rubber-equal');
    } else if (autoNeededWidth <= availableWidth) {
      setLayoutMode('rubber-auto');
    } else if (viewportWidth < 480 && resolvedItems.length <= 3) {
      setLayoutMode('select');
    } else {
      setLayoutMode('scroll');
    }
  }, [equalSlots, inset, resolvedItems]);

  const itemSignature = resolvedItems
    .map((it) => `${it.value}:${typeof it.label === 'string' ? it.label : ''}`)
    .join('|');

  useIsoLayoutEffect(() => {
    recomputeLayout();
    const ro = new ResizeObserver(() => {
      recomputeLayout();
      updateScrollEdges();
    });
    if (containerRef.current) ro.observe(containerRef.current);
    if (containerRef.current?.parentElement) {
      ro.observe(containerRef.current.parentElement);
    }
    window.addEventListener('resize', recomputeLayout);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(recomputeLayout);
    }
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recomputeLayout);
    };
  }, [itemSignature, recomputeLayout, updateScrollEdges]);

  // Keep active chip visible horizontally inside the chip row without scrolling the window
  useEffect(() => {
    if (layoutMode !== 'scroll') return;
    const row = scrollRowRef.current;
    const activeChip = chipRefs.current[activeIndex];
    if (row && activeChip) {
      const chipLeft = activeChip.offsetLeft;
      const chipRight = chipLeft + activeChip.offsetWidth;
      if (chipLeft < row.scrollLeft) {
        row.scrollLeft = Math.max(0, chipLeft - 8);
      } else if (chipRight > row.scrollLeft + row.clientWidth) {
        row.scrollLeft = chipRight - row.clientWidth + 8;
      }
    }
    const raf = requestAnimationFrame(updateScrollEdges);
    return () => cancelAnimationFrame(raf);
  }, [activeIndex, layoutMode, itemSignature, updateScrollEdges]);

  const handleScrollKeyDown = (e) => {
    if (disabled || resolvedItems.length === 0) return;
    const last = resolvedItems.length - 1;
    let nextIdx = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = Math.min(last, activeIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = Math.max(0, activeIndex - 1);
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = last;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    if (nextIdx !== activeIndex) {
      handleSelectValue(resolvedItems[nextIdx].value, nextIdx);
      chipRefs.current[nextIdx]?.focus();
    }
  };

  // Edge fade mask when overflowing in horizontal scroll chip mode
  const maskImage =
    scrollEdges.left && scrollEdges.right
      ? 'linear-gradient(to right, transparent 0%, black 24px, black calc(100% - 24px), transparent 100%)'
      : scrollEdges.right
      ? 'linear-gradient(to right, black 0%, black calc(100% - 24px), transparent 100%)'
      : scrollEdges.left
      ? 'linear-gradient(to right, transparent 0%, black 24px, black 100%)'
      : undefined;

  return (
    <div
      ref={containerRef}
      className={`relative max-w-full min-w-0 ${
        layoutMode === 'scroll' || layoutMode === 'select' ? 'w-full' : 'w-full sm:w-auto'
      } ${className}`}
      data-segmented-mode={layoutMode}
    >
      {/* Hidden natural-width measurement strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 h-0 w-full overflow-hidden"
      >
        <div ref={measureRowRef} className="inline-flex items-center whitespace-nowrap">
          {resolvedItems.map((item, idx) => (
            <span
              key={item.value}
              ref={(el) => {
                measureItemRefs.current[idx] = el;
              }}
              className="inline-flex items-center gap-1.5 px-3.5 text-sm font-medium whitespace-nowrap min-w-[44px]"
            >
              {item.icon}
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {layoutMode === 'select' ? (
        <AppSelect
          options={resolvedItems.map((it) => ({ value: it.value, label: it.label }))}
          value={activeValue}
          onChange={(e, val) => handleSelectValue(val !== undefined ? val : e?.target?.value)}
          disabled={disabled}
          aria-label={ariaLabel}
          className="w-full"
        />
      ) : layoutMode === 'scroll' ? (
        <div className="relative w-full max-w-full min-w-0 overflow-hidden rounded-[12px] bg-surface-2 border border-line p-1">
          <div
            ref={scrollRowRef}
            role="radiogroup"
            aria-label={ariaLabel}
            aria-disabled={disabled || undefined}
            data-scroll-container="true"
            onScroll={updateScrollEdges}
            style={
              maskImage
                ? { WebkitMaskImage: maskImage, maskImage }
                : undefined
            }
            className="flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
          >
            {resolvedItems.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.value}
                  ref={(el) => {
                    chipRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  tabIndex={isActive ? 0 : -1}
                  disabled={disabled}
                  onClick={() => handleSelectValue(item.value, idx)}
                  onKeyDown={handleScrollKeyDown}
                  className={`snap-start shrink-0 whitespace-nowrap min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-[9px] text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? 'bg-primary text-on-primary font-semibold shadow-2xs'
                      : 'bg-transparent text-muted hover:text-ink hover:bg-surface'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <RubberSegment
          items={resolvedItems}
          value={activeValue}
          onChange={handleSelectValue}
          trackColor="rgb(var(--surface-2))"
          thumbColor="rgb(var(--primary))"
          textColor="rgb(var(--muted))"
          activeTextColor="rgb(var(--on-primary))"
          size={size}
          radius={radius}
          inset={inset}
          equalSlots={layoutMode === 'rubber-equal'}
          disabled={disabled}
          className="max-w-full"
          aria-label={ariaLabel}
          {...props}
        />
      )}
    </div>
  );
}
