import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || 'Image preview'}
        className={`flex flex-col items-center justify-center gap-3 p-6 text-center pt-surface ${className}`}
        style={{
          backgroundImage:
            'radial-gradient(circle at 25% 20%, color-mix(in srgb, var(--pt-accent) 18%, transparent), transparent 60%)',
        }}
      >
        <ImageIcon className="w-7 h-7 opacity-50" style={{ color: 'var(--pt-muted)' }} />
        <span className="text-xs font-medium pt-text-muted max-w-[200px] truncate">
          {fallbackLabel || alt || 'Media preview'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
