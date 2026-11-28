import React, { useRef } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import './ScrollVelocity.css';

/**
 * ScrollVelocity: Smooth velocity-driven text ticker banner.
 * Used for the slow brand band between stats and Moments:
 * "ATTEND - LEARN - EARN - GET RECOGNIZED"
 */
export default function ScrollVelocity({
  texts = ['ATTEND - LEARN - EARN - GET RECOGNIZED'],
  velocity = 3,
  className = '',
  numCopies = 4,
}) {
  const prefersReduced = useReducedMotion();
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 50,
    stiffness: 400,
  });

  const velocityFactor = useTransform(smoothVelocity, [0, 1000], [0, 4], {
    clamp: false,
  });

  const x = useTransform(baseX, (v) => `${(v % 100)}%`);

  useAnimationFrame((_, delta) => {
    if (prefersReduced) return;
    let moveBy = (velocity * (delta / 1000)) * (1 + Math.abs(velocityFactor.get()));
    baseX.set(baseX.get() - moveBy);
  });

  const content = texts.join(' • ');

  return (
    <div
      data-motion="scroll-velocity"
      className={`scroll-velocity py-4 sm:py-6 overflow-hidden border-y border-line/60 bg-surface-2/30 select-none ${className}`}
      aria-hidden="true"
    >
      <motion.div
        className="scroll-velocity__scroller text-sm sm:text-base md:text-lg tracking-widest font-semibold"
        style={{ x: prefersReduced ? 0 : x }}
      >
        {Array.from({ length: numCopies }).map((_, i) => (
          <span key={i} className="scroll-velocity__item shrink-0">
            <span>{content}</span>
            <span className="scroll-velocity__sep" />
          </span>
        ))}
      </motion.div>
    </div>
  );
}
