import React, { useMemo } from 'react';
import { motion } from 'motion/react';

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

export function segmentGraphemes(str) {
  if (!str) return [];
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(str), (seg) => seg.segment);
  }
  return Array.from(str);
}

export default function SplitText({
  text = '',
  className = '',
  delay = 50,
  animationFrom = { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
  animationTo = { opacity: 1, filter: 'none', transform: 'none' },
  easing = [0.22, 1, 0.36, 1],
  threshold = 0.1,
  rootMargin = '0px',
  textAlign = 'left',
  immediate = false,
  onLetterAnimationComplete,
}) {
  const words = useMemo(() => {
    return String(text || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => segmentGraphemes(word));
  }, [text]);

  return (
    <span
      className={`inline-block max-w-full ${className}`}
      style={{ textAlign, overflowWrap: 'anywhere', paddingBottom: '0.12em' }}
    >
      {words.map((wordGraphemes, wordIndex) => {
        const isLongWord = wordGraphemes.length > 14;
        const baseIndex = words
          .slice(0, wordIndex)
          .reduce((acc, w) => acc + w.length, 0);

        return (
          <React.Fragment key={`word-${wordIndex}`}>
            <span
              style={{
                display: 'inline-block',
                maxWidth: '100%',
                whiteSpace: isLongWord ? 'normal' : 'nowrap',
                overflowWrap: 'anywhere',
                paddingBottom: '0.12em',
              }}
            >
              {wordGraphemes.map((grapheme, charIndex) => {
                const index = baseIndex + charIndex;
                const isLast =
                  wordIndex === words.length - 1 && charIndex === wordGraphemes.length - 1;

                return (
                  <motion.span
                    key={`g-${wordIndex}-${charIndex}`}
                    initial={animationFrom}
                    animate={immediate ? animationTo : undefined}
                    whileInView={!immediate ? animationTo : undefined}
                    viewport={!immediate ? { once: true, amount: threshold, margin: rootMargin } : undefined}
                    transition={{
                      duration: 0.45,
                      delay: (index * delay) / 1000,
                      ease: easing,
                    }}
                    onAnimationComplete={isLast ? onLetterAnimationComplete : undefined}
                    style={{
                      display: 'inline-block',
                      paddingBottom: '0.12em',
                      willChange: 'transform, opacity',
                    }}
                  >
                    {grapheme}
                  </motion.span>
                );
              })}
            </span>
            {wordIndex < words.length - 1 ? ' ' : null}
          </React.Fragment>
        );
      })}
    </span>
  );
}
