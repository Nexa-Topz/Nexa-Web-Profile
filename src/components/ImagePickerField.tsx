import { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Upload, X } from 'lucide-react';
import { BUNDLED_IMAGES } from '../data/defaults.ts';
import { uploadMediaAsset } from '../lib/api.ts';
import type { MediaAsset } from '../types/portfolio.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ImagePickerFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  token: string;
  mediaAssets: MediaAsset[];
  onMediaUploaded: (asset: MediaAsset) => void;
}

export function ImagePickerField({
  label,
  value,
  onChange,
  token,
  mediaAssets,
  onMediaUploaded,
}: ImagePickerFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Use JPEG, PNG, WebP, or GIF.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Max file size is 4 MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const asset = await uploadMediaAsset(token, file.name, dataUrl);
      onMediaUploaded(asset);
      onChange(asset.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium pt-text-muted">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border pt-btn-radius pt-border hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Gallery</span>
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border pt-btn-radius pt-border hover:opacity-80 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="w-16 h-12 shrink-0 overflow-hidden border pt-btn-radius pt-border pt-surface">
          <ResilientImage src={value} alt={label} className="w-full h-full object-cover" />
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... or /api/media/..."
          className="flex-1 min-w-0 px-3 py-2 text-xs border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
          style={{ borderColor: 'var(--pt-border)', color: 'var(--pt-text)' }}
        />
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {pickerOpen && (
        <div className="p-3 border pt-btn-radius pt-surface space-y-3">
          <div className="flex items-center justify-between text-xs pt-text-muted">
            <span>Select an image</span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="hover:opacity-100 opacity-70 cursor-pointer"
              aria-label="Close gallery"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {[...mediaAssets.map((m) => ({ id: m.id, label: m.name, url: m.url })), ...BUNDLED_IMAGES].map(
              (item) => {
                const active = value === item.url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChange(item.url);
                      setPickerOpen(false);
                    }}
                    className="relative aspect-[4/3] overflow-hidden border pt-btn-radius cursor-pointer group"
                    style={{
                      borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                    }}
                    title={item.label}
                  >
                    <ResilientImage
                      src={item.url}
                      alt={item.label}
                      className="w-full h-full object-cover"
                    />
                    {active && (
                      <span
                        className="absolute inset-0 flex items-center justify-center bg-black/50"
                        style={{ color: 'var(--pt-accent)' }}
                      >
                        <Check className="w-4 h-4" />
                      </span>
                    )}
                  </button>
                );
              },
            )}
          </div>
        </div>
      )}
    </div>
  );
}
