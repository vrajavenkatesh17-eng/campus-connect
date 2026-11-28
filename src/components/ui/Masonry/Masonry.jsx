import { useEffect, useState, useMemo } from 'react';
import { X, ChevronLeft, ChevronRight, Maximize2, Flag, Send } from 'lucide-react';
import { requestPhotoRemoval } from '../../../hooks/usePublicGallery';
import './Masonry.css';

export default function Masonry({ items = [], className = '', onPhotoRemoved }) {
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [removalModalOpen, setRemovalModalOpen] = useState(false);
  const [removalReason, setRemovalReason] = useState('');
  const [removalEmail, setRemovalEmail] = useState('');
  const [isSubmittingRemoval, setIsSubmittingRemoval] = useState(false);
  const [removalSuccessMessage, setRemovalSuccessMessage] = useState('');
  const [removalErrorMessage, setRemovalErrorMessage] = useState('');

  const safeItems = useMemo(() => {
    return Array.isArray(items) ? items.filter((item) => Boolean(item && item.src)) : [];
  }, [items]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !removalModalOpen) setLightboxIdx(null);
      if (e.key === 'ArrowRight' && !removalModalOpen) setLightboxIdx((prev) => (prev + 1) % (safeItems.length || 1));
      if (e.key === 'ArrowLeft' && !removalModalOpen) setLightboxIdx((prev) => (prev - 1 + (safeItems.length || 1)) % (safeItems.length || 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, safeItems.length, removalModalOpen]);

  const activeItem = lightboxIdx !== null && safeItems[lightboxIdx] ? safeItems[lightboxIdx] : null;

  const handleRemovalSubmit = async (e) => {
    e.preventDefault();
    if (!activeItem || !removalReason.trim()) return;

    setIsSubmittingRemoval(true);
    setRemovalErrorMessage('');
    try {
      await requestPhotoRemoval(activeItem.id, removalReason, removalEmail);
      setRemovalSuccessMessage('Removal notice submitted. The photo is placed under administrative review and temporarily hidden.');
      setTimeout(() => {
        setRemovalModalOpen(false);
        setRemovalReason('');
        setRemovalEmail('');
        setRemovalSuccessMessage('');
        setLightboxIdx(null);
        if (onPhotoRemoved) onPhotoRemoved(activeItem.id);
      }, 1500);
    } catch (err) {
      setRemovalErrorMessage(err.message || 'Failed to submit removal request.');
    } finally {
      setIsSubmittingRemoval(false);
    }
  };

  return (
    <>
      <div className={`rb-masonry ${className}`}>
        {safeItems.map((item, idx) => (
          <figure
            key={item.id || `${item.src}-${idx}`}
            className="rb-masonry__item group rounded-[16px] overflow-hidden border border-line bg-surface shadow-xs hover:border-primary/40 transition-colors relative"
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="relative block w-full overflow-hidden bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary text-left"
              aria-label={`Open photo: ${item.title || item.alt || 'Event moment'}`}
            >
              <img
                src={item.src}
                alt={item.alt || item.title || 'Campus event moment'}
                loading="lazy"
                className="w-full h-auto block object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />

              {item.isNew && (
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-primary text-on-primary text-[12px] font-bold shadow-xs">
                  New
                </span>
              )}

              {item.featured && (
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[12px] font-bold shadow-xs">
                  Featured
                </span>
              )}

              <span className="absolute bottom-3 right-3 p-1.5 rounded-full bg-surface/85 text-ink opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                <Maximize2 className="w-4 h-4" />
              </span>
            </button>
            <figcaption className="p-3.5 space-y-1">
              <p className="text-sm font-semibold text-ink line-clamp-1">
                {item.title || 'Event Highlight'}
              </p>
              {item.caption && (
                <p className="text-xs text-ink/85 line-clamp-2">{item.caption}</p>
              )}
              {item.subtitle && (
                <p className="text-xs text-muted line-clamp-1">{item.subtitle}</p>
              )}
            </figcaption>
          </figure>
        ))}
      </div>

      {activeItem && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title || 'Gallery photo preview'}
          onClick={() => {
            if (!removalModalOpen) setLightboxIdx(null);
          }}
        >
          <div
            className="relative max-w-5xl w-full max-h-[92dvh] flex flex-col bg-surface rounded-[20px] border border-line overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface">
              <div className="min-w-0 pr-4">
                <h3 className="text-sm font-bold text-ink truncate">{activeItem.title}</h3>
                {activeItem.subtitle && (
                  <p className="text-xs text-muted truncate">{activeItem.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="p-2 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Image Viewport */}
            <div className="relative flex-1 min-h-0 bg-black/95 flex items-center justify-center p-2 sm:p-4">
              <img
                src={activeItem.src}
                alt={activeItem.alt || activeItem.title || 'Gallery image'}
                className="max-h-[64dvh] max-w-full object-contain rounded-lg"
              />
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((prev) => (prev - 1 + items.length) % items.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-surface/90 text-ink border border-line hover:bg-surface shadow-md"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((prev) => (prev + 1) % items.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-surface/90 text-ink border border-line hover:bg-surface shadow-md"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Modal Footer with Removal Notice link */}
            <div className="px-4 py-3 border-t border-line bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink">
              <div className="flex-1 min-w-0 text-muted">
                {activeItem.caption ? (
                  <p className="italic line-clamp-2">&quot;{activeItem.caption}&quot;</p>
                ) : (
                  <p>Francis Xavier Engineering College Institutional Moments Archive</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRemovalModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-danger font-medium transition-colors shrink-0 select-none"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Request removal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Removal Notice Dialog */}
      {removalModalOpen && activeItem && (
        <div
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request photo removal"
        >
          <div className="relative max-w-md w-full bg-surface rounded-[20px] border border-line p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-ink flex items-center gap-2">
                <Flag className="w-4 h-4 text-danger" />
                <span>Request Photo Removal</span>
              </h4>
              <button
                type="button"
                onClick={() => setRemovalModalOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface-2"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Submit an institutional privacy or sensitivity notice for this photo. It will be placed under review and temporarily hidden pending administrative moderation.
            </p>

            <form onSubmit={handleRemovalSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
                  Reason for Removal <span className="text-danger">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={removalReason}
                  onChange={(e) => setRemovalReason(e.target.value)}
                  placeholder="e.g. Non-consensual appearance, unaligned photo, or student privacy concern"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
                  Contact Email (Optional)
                </label>
                <input
                  type="email"
                  value={removalEmail}
                  onChange={(e) => setRemovalEmail(e.target.value)}
                  placeholder="student@francisxavier.ac.in"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {removalErrorMessage && (
                <p className="text-xs text-danger font-medium">{removalErrorMessage}</p>
              )}
              {removalSuccessMessage && (
                <p className="text-xs text-success font-medium">{removalSuccessMessage}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setRemovalModalOpen(false)}
                  disabled={isSubmittingRemoval}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-muted hover:bg-surface-2 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRemoval || !removalReason.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-danger text-white hover:bg-danger/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingRemoval ? 'Submitting...' : 'Submit Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
