import { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  thumb?: boolean;
}

function resolveThumbSrc(src: string, thumb: boolean): string {
  if (!thumb || !src) return src;
  return src.replace(/^(\/images\/catalog\/(?:v2_)?image\d+)\.webp$/, '$1_thumb.webp');
}

export function SafeImage({ src, alt, className = '', priority = false, thumb = false }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const effectiveSrc = !thumbFailed ? resolveThumbSrc(src, thumb) : src;

  if (failed || !effectiveSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-surface-container text-on-surface-variant p-4 text-center ${className}`}
      >
        <span className="material-symbols-outlined text-[32px] text-primary/60 mb-1" aria-hidden="true">
          checkroom
        </span>
        <span className="text-xs font-medium line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-surface-container">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-surface-container via-surface-warm to-surface-container animate-pulse"
        />
      )}
      <img
        src={effectiveSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (thumb && !thumbFailed && effectiveSrc !== src) {
            setThumbFailed(true);
          } else {
            setFailed(true);
          }
        }}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
