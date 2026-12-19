import { useCallback, useEffect, useRef, useState } from 'react';
import { SafeImage } from './SafeImage';

interface ProductGalleryProps {
  images: string[];
  alt: string;
  activeIndex: number;
  onChangeIndex: (index: number) => void;
}

export function ProductGallery({ images, alt, activeIndex, onChangeIndex }: ProductGalleryProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  const safeImages = images.length > 0 ? images : [''];
  const total = safeImages.length;

  const goTo = useCallback(
    (idx: number) => {
      const clamped = (idx + total) % total;
      onChangeIndex(clamped);
      const track = trackRef.current;
      if (track) {
        track.scrollTo({
          left: clamped * track.clientWidth,
          behavior: 'smooth',
        });
      }
      thumbRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    },
    [onChangeIndex, total]
  );

  // Sync scroll position when parent changes activeIndex (e.g. color switch)
  useEffect(() => {
    const track = trackRef.current;
    if (track && Math.abs(track.scrollLeft - activeIndex * track.clientWidth) > 8) {
      track.scrollTo({ left: activeIndex * track.clientWidth, behavior: 'auto' });
    }
    setZoomLevel(1);
  }, [activeIndex, images]);

  // Keyboard navigation inside zoom lightbox
  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setZoomLevel(1);
      } else if (e.key === 'ArrowRight' && total > 1) {
        goTo(activeIndex + 1);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        goTo(activeIndex - 1);
      } else if (e.key === '+' || e.key === '=') {
        setZoomLevel((z) => Math.min(3.25, +(z + 0.5).toFixed(2)));
      } else if (e.key === '-') {
        setZoomLevel((z) => Math.max(1, +(z - 0.5).toFixed(2)));
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [zoomOpen, activeIndex, total, goTo]);

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < total) {
      onChangeIndex(nextIdx);
    }
  };

  return (
    <div className="lg:col-span-7 flex flex-col gap-3.5 lg:sticky lg:top-24 min-w-0">
      {/* Main Swipeable Carousel */}
      <div className="relative rounded-lg overflow-hidden bg-surface-container border border-outline-variant group">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar touch-pan-x"
          style={{ scrollbarWidth: 'none' }}
        >
          {safeImages.map((img, i) => (
            <div
              key={`${img}-${i}`}
              className="w-full shrink-0 snap-center aspect-[3/4] max-h-[600px] sm:max-h-[660px] bg-surface-container"
            >
              <button
                type="button"
                aria-label={`Open full view of ${alt} photo ${i + 1}`}
                onClick={() => {
                  onChangeIndex(i);
                  setZoomLevel(1);
                  setZoomOpen(true);
                }}
                className="w-full h-full block cursor-zoom-in"
              >
                <SafeImage
                  src={img}
                  alt={`${alt} view ${i + 1}`}
                  priority={i === 0}
                  className="w-full h-full object-cover"
                />
              </button>
            </div>
          ))}
        </div>

        {/* Left / Right Navigation Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(activeIndex - 1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[42px] min-h-[42px] sm:min-w-[46px] sm:min-h-[46px] rounded-full bg-surface/92 hover:bg-surface text-on-surface border border-outline-variant/60 shadow-md flex items-center justify-center transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={() => goTo(activeIndex + 1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 min-w-[42px] min-h-[42px] sm:min-w-[46px] sm:min-h-[46px] rounded-full bg-surface/92 hover:bg-surface text-on-surface border border-outline-variant/60 shadow-md flex items-center justify-center transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[24px]">chevron_right</span>
            </button>
          </>
        )}

        {/* Counter Pill */}
        {total > 1 && (
          <div className="absolute bottom-3.5 left-3.5 px-2.5 py-1 rounded-full bg-charcoal/75 text-on-charcoal text-[11px] font-mono font-semibold tabular-nums">
            {activeIndex + 1} / {total}
          </div>
        )}

        {/* Zoom Button */}
        <button
          type="button"
          onClick={() => {
            setZoomLevel(1);
            setZoomOpen(true);
          }}
          aria-label="Zoom product photo"
          className="absolute bottom-3.5 right-3.5 min-h-[40px] px-3.5 rounded-full bg-surface/92 hover:bg-surface text-on-surface border border-outline-variant/60 shadow-sm inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">zoom_in</span>
          <span>Zoom</span>
        </button>

        {/* Dot Indicators on Mobile */}
        {total > 1 && (
          <div className="sm:hidden absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {safeImages.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to photo ${i + 1}`}
                onClick={() => goTo(i)}
                className={`h-1.5 rounded-full transition-all ${
                  activeIndex === i ? 'w-5 bg-primary' : 'w-1.5 bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Thumbnail Strip */}
      {total > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 scroll-smooth">
          {safeImages.map((img, i) => (
            <button
              key={`${img}-thumb-${i}`}
              ref={(el) => {
                thumbRefs.current[i] = el;
              }}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Select photo ${i + 1}`}
              className={`w-[72px] h-[88px] sm:w-20 sm:h-24 rounded-md overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                activeIndex === i
                  ? 'border-primary ring-2 ring-primary/20'
                  : 'border-outline-variant opacity-75 hover:opacity-100'
              }`}
            >
              <SafeImage src={img} alt={`${alt} thumbnail ${i + 1}`} thumb className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Interactive Zoom Lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/92 flex flex-col justify-between p-3 sm:p-6"
          onClick={() => {
            setZoomOpen(false);
            setZoomLevel(1);
          }}
        >
          {/* Top Toolbar */}
          <div
            className="flex items-center justify-between gap-3 text-white z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs sm:text-sm font-medium truncate max-w-[50vw]">
              {alt} {total > 1 ? `(${activeIndex + 1}/${total})` : ''}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoomLevel <= 1}
                onClick={() => setZoomLevel((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                className="min-w-[38px] min-h-[38px] rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">remove</span>
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel(1)}
                className="px-2.5 min-h-[38px] rounded-full bg-white/15 hover:bg-white/25 text-xs font-mono font-semibold cursor-pointer"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoomLevel >= 3.25}
                onClick={() => setZoomLevel((z) => Math.min(3.25, +(z + 0.5).toFixed(2)))}
                className="min-w-[38px] min-h-[38px] rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">add</span>
              </button>
              <button
                type="button"
                aria-label="Close zoom"
                onClick={() => {
                  setZoomOpen(false);
                  setZoomLevel(1);
                }}
                className="ml-1 min-w-[40px] min-h-[40px] rounded-full bg-white text-charcoal flex items-center justify-center shadow cursor-pointer"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
          </div>

          {/* Image Viewport with Scroll/Pan When Zoomed */}
          <div
            className="relative flex-1 flex items-center justify-center overflow-auto my-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={safeImages[activeIndex]}
              alt={alt}
              onDoubleClick={() => setZoomLevel((z) => (z > 1 ? 1 : 2))}
              onClick={() => setZoomLevel((z) => (z === 1 ? 1.75 : z < 2.5 ? 2.5 : 1))}
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: 'center center',
              }}
              className={`max-h-[76vh] w-auto object-contain rounded-md transition-transform duration-200 select-none ${
                zoomLevel > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />

            {total > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => goTo(activeIndex - 1)}
                  aria-label="Previous photo"
                  className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 min-w-[46px] min-h-[46px] rounded-full bg-white/90 hover:bg-white text-charcoal shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[26px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={() => goTo(activeIndex + 1)}
                  aria-label="Next photo"
                  className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 min-w-[46px] min-h-[46px] rounded-full bg-white/90 hover:bg-white text-charcoal shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[26px]">chevron_right</span>
                </button>
              </>
            )}
          </div>

          {/* Bottom Thumbnails inside Lightbox */}
          {total > 1 && (
            <div
              className="flex justify-center gap-2 overflow-x-auto pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {safeImages.map((img, i) => (
                <button
                  key={`lb-${img}-${i}`}
                  type="button"
                  onClick={() => goTo(i)}
                  className={`w-12 h-14 rounded border-2 overflow-hidden shrink-0 cursor-pointer ${
                    activeIndex === i ? 'border-accent' : 'border-white/30 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
