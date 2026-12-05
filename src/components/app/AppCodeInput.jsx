/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Architected & Patented by Krish & Ihsan. All Rights Reserved.
 *
 * AppCodeInput: Design System Verification Code Wrapper
 * Wraps React Bits CodeSlots with slot machine digit animations, auto-focus,
 * and ResizeObserver-driven responsive slot sizing so 12-char codes fit 360px+ viewports.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import CodeSlots from '../ui/CodeSlots/CodeSlots';

export default function AppCodeInput({
  length = 6,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  status = 'idle', // 'idle' | 'success' | 'error'
  disabled = false,
  autoFocus = false,
  className = '',
  ...props
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const wrapRef = useRef(null);
  const [slotMetrics, setSlotMetrics] = useState({ slotSize: 44, gap: 8 });

  useEffect(() => {
    const updateSizing = () => {
      const el = wrapRef.current;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const avail = Math.min(el ? el.clientWidth : vw - 32, vw - 32);
      if (avail <= 0) return;

      const nextGap = avail < 520 ? 4 : 10;
      const maxSlot = Math.floor((avail - (length - 1) * nextGap) / Math.max(length, 1));
      const nextSize = Math.min(48, Math.max(22, maxSlot));
      setSlotMetrics((prev) =>
        prev.slotSize === nextSize && prev.gap === nextGap
          ? prev
          : { slotSize: nextSize, gap: nextGap }
      );
    };

    updateSizing();
    const ro = new ResizeObserver(updateSizing);
    if (wrapRef.current) ro.observe(wrapRef.current);
    window.addEventListener('resize', updateSizing);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSizing);
    };
  }, [length]);

  return (
    <div
      ref={wrapRef}
      className={`w-full max-w-full min-w-0 flex flex-col items-center justify-center ${className}`}
    >
      <CodeSlots
        length={length}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        onComplete={onComplete}
        status={status}
        disabled={disabled}
        autoFocus={autoFocus}
        slotColor="rgb(var(--surface-2))"
        accentColor="rgb(var(--primary))"
        inkColor="rgb(var(--ink))"
        digitColor="rgb(var(--ink))"
        dangerColor="rgb(var(--danger))"
        slotSize={slotMetrics.slotSize}
        height={48}
        gap={slotMetrics.gap}
        radius={slotMetrics.slotSize < 32 ? 8 : 12}
        ariaLabel="Verification code input"
        {...props}
      />
    </div>
  );
}
