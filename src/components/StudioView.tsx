import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  Download,
  Eye,
  EyeOff,
  FolderKanban,
  Image as ImageIcon,
  Inbox,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  Wrench,
} from 'lucide-react';
import { FONT_PAIRINGS, THEME_PRESETS } from '../data/defaults.ts';
import {
  changeStudioPassword,
  fetchMediaAssets,
  fetchMessages,
  fetchStudioMe,
  fetchStudioStatus,
  loginStudio,
  removeMediaAsset,
  removeMessage,
  resetPortfolio,
  savePortfolio,
  setMessageRead,
  setupStudioPassword,
  uploadMediaAsset,
} from '../lib/api.ts';
import { makeId } from '../lib/theme.ts';
import type {
  AmbiencePreset,
  ContactLinkItem,
  ContactLinkType,
  ContactMessage,
  FontPairingId,
  HeroImageMotion,
  MediaAsset,
  MotionPreset,
  PortfolioConfig,
  ProjectItem,
  RadiusPreset,
  SkillItem,
  StudioStatus,
} from '../types/portfolio.ts';
import { ImagePickerField } from './ImagePickerField.tsx';
import { ResilientImage } from './ResilientImage.tsx';

type StudioTab =
  | 'identity'
  | 'appearance'
  | 'motion'
  | 'sections'
  | 'projects'
  | 'skills'
  | 'links'
  | 'media'
  | 'inbox'
  | 'system';

interface StudioViewProps {
  draft: PortfolioConfig;
  savedConfig: PortfolioConfig;
  onDraftChange: (next: PortfolioConfig) => void;
  onSaved: (next: PortfolioConfig) => void;
  onPreview: () => void;
  onExit: () => void;
  token: string | null;
  onTokenChange: (token: string | null) => void;
}

const CONTACT_TYPES: Array<{ value: ContactLinkType; label: string; placeholder: string }> = [
  { value: 'email', label: 'Email', placeholder: 'hello@yourdomain.com' },
  { value: 'phone', label: 'Phone', placeholder: '+94 7X XXX XXXX' },
  { value: 'whatsapp', label: 'WhatsApp', placeholder: '+947XXXXXXXX' },
  { value: 'telegram', label: 'Telegram', placeholder: '@username' },
  { value: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { value: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { value: 'x', label: 'X / Twitter', placeholder: 'https://x.com/username' },
  { value: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
  { value: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
  { value: 'website', label: 'Website', placeholder: 'https://yourdomain.com' },
  { value: 'location', label: 'Location', placeholder: 'Colombo, Sri Lanka' },
  { value: 'custom', label: 'Custom Link', placeholder: 'https://...' },
];

export function StudioView({
  draft,
  savedConfig,
  onDraftChange,
  onSaved,
  onPreview,
  onExit,
  token,
  onTokenChange,
}: StudioViewProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<Omit<StudioStatus, 'studioPath'> | null>(null);
  const [fullStatus, setFullStatus] = useState<StudioStatus | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<StudioTab>('identity');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Password change fields
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // About highlights draft text
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const mediaFileRef = useRef<HTMLInputElement | null>(null);

  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(savedConfig);

  useEffect(() => {
    let active = true;
    fetchStudioStatus()
      .then((s) => {
        if (active) setAuthStatus(s);
      })
      .catch((err) => {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'Unable to reach server.');
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([fetchStudioMe(token), fetchMessages(token), fetchMediaAssets(token)])
      .then(([me, msgs, assets]) => {
        if (!active) return;
        setFullStatus(me);
        setMessages(msgs);
        setMediaAssets(assets);
      })
      .catch(() => {
        if (!active) return;
        onTokenChange(null);
      });
    return () => {
      active = false;
    };
  }, [token, onTokenChange]);

  const showToast = (kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!authStatus) return;

    if (!authStatus.configured && passwordInput !== confirmInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = authStatus.configured
        ? await loginStudio(passwordInput)
        : await setupStudioPassword(passwordInput);
      setPasswordInput('');
      setConfirmInput('');
      onTokenChange(res.token);
      if (!authStatus.configured) {
        setAuthStatus({ ...authStatus, configured: true });
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const saved = await savePortfolio(token, draft);
      onSaved(saved);
      onDraftChange(saved);
      showToast('success', 'Changes saved.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!token) return;
    try {
      const fresh = await resetPortfolio(token);
      onSaved(fresh);
      onDraftChange(fresh);
      setConfirmReset(false);
      showToast('success', 'Restored default portfolio.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.identity.brandName.toLowerCase().replace(/\s+/g, '-')}-portfolio.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortfolioConfig;
      if (!parsed.identity || !parsed.theme || !Array.isArray(parsed.projects)) {
        throw new Error('Invalid backup structure');
      }
      onDraftChange(parsed);
      showToast('success', 'Backup loaded into draft. Click Save Changes to publish.');
    } catch {
      showToast('error', 'Could not import JSON file.');
    } finally {
      if (importFileRef.current) importFileRef.current.value = '';
    }
  };

  const handleMediaFileUpload = async (file: File | undefined) => {
    if (!file || !token) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      showToast('error', 'Only JPEG, PNG, WebP, and GIF images are allowed.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('error', 'Image must be 4 MB or smaller.');
      return;
    }
    setUploadingMedia(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Read error'));
        reader.readAsDataURL(file);
      });
      const asset = await uploadMediaAsset(token, file.name, dataUrl);
      setMediaAssets((prev) => [asset, ...prev]);
      showToast('success', 'Image uploaded.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(false);
      if (mediaFileRef.current) mediaFileRef.current.value = '';
    }
  };

  const unreadCount = messages.filter((m) => !m.read).length;

  // Auth Gate
  if (!token) {
    return (
      <div className="pt-canvas flex items-center justify-center p-6 min-h-screen">
        <div className="w-full max-w-md border pt-card-radius pt-surface p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5" style={{ color: 'var(--pt-accent)' }} />
              <h1 className="font-display text-xl font-semibold tracking-tight">
                {draft.identity.brandName} Studio
              </h1>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="text-xs pt-text-muted hover:underline cursor-pointer"
            >
              Return
            </button>
          </div>

          {statusLoading ? (
            <p className="text-sm pt-text-muted">Checking studio status...</p>
          ) : (
            <>
              <p className="text-sm pt-text-muted leading-relaxed">
                {authStatus?.configured
                  ? 'Enter your studio password to customize colors, animations, images, projects, skills, and private contact links.'
                  : 'First-time setup: create a studio password (at least 6 characters). Setting ADMIN_PASSCODE in your hosting environment variables will always override this.'}
              </p>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium pt-text-muted">
                    {authStatus?.configured ? 'Studio Password' : 'New Studio Password'}
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoFocus
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
                    style={{ borderColor: 'var(--pt-border)', color: 'var(--pt-text)' }}
                  />
                </label>

                {!authStatus?.configured && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium pt-text-muted">Confirm Password</span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmInput}
                      onChange={(e) => setConfirmInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
                      style={{ borderColor: 'var(--pt-border)', color: 'var(--pt-text)' }}
                    />
                  </label>
                )}

                {authError && <p className="text-xs text-red-400">{authError}</p>}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full px-4 py-2.5 text-sm font-semibold pt-accent-btn disabled:opacity-50 cursor-pointer"
                >
                  {authSubmitting
                    ? 'Verifying...'
                    : authStatus?.configured
                      ? 'Unlock Studio'
                      : 'Create Password & Enter'}
                </button>
              </form>

              {authStatus && (
                <div className="pt-4 border-t pt-border flex items-center justify-between text-xs pt-text-muted">
                  <span>Storage</span>
                  <span>
                    {authStatus.dbConnected
                      ? `MongoDB (${authStatus.dbName || 'connected'})`
                      : 'Local preview store'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof UserRound; badge?: number }> = [
    { id: 'identity', label: 'Identity', icon: UserRound },
    { id: 'appearance', label: 'Theme', icon: Palette },
    { id: 'motion', label: 'Motion', icon: Sparkles },
    { id: 'sections', label: 'Sections', icon: LayoutGrid },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'skills', label: 'Skills', icon: Wrench },
    { id: 'links', label: 'Links', icon: Link2 },
    { id: 'media', label: 'Media', icon: ImageIcon },
    { id: 'inbox', label: 'Inbox', icon: Inbox, badge: unreadCount },
    { id: 'system', label: 'System', icon: Database },
  ];

  const updateIdentity = (patch: Partial<PortfolioConfig['identity']>) =>
    onDraftChange({ ...draft, identity: { ...draft.identity, ...patch } });

  const updateTheme = (patch: Partial<PortfolioConfig['theme']>) =>
    onDraftChange({ ...draft, theme: { ...draft.theme, ...patch } });

  const updateColors = (patch: Partial<PortfolioConfig['theme']['colors']>) =>
    onDraftChange({
      ...draft,
      theme: { ...draft.theme, presetName: 'Custom', colors: { ...draft.theme.colors, ...patch } },
    });

  const updateMotion = (patch: Partial<PortfolioConfig['motion']>) =>
    onDraftChange({ ...draft, motion: { ...draft.motion, ...patch } });

  const updateSections = (patch: Partial<PortfolioConfig['sections']>) =>
    onDraftChange({ ...draft, sections: { ...draft.sections, ...patch } });

  const updateProject = (id: string, patch: Partial<ProjectItem>) =>
    onDraftChange({
      ...draft,
      projects: draft.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });

  const moveProject = (index: number, delta: number) => {
    const next = [...draft.projects];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onDraftChange({ ...draft, projects: next });
  };

  const addProject = () => {
    const newItem: ProjectItem = {
      id: makeId('proj'),
      title: 'New Project',
      category: 'Web App',
      year: String(new Date().getFullYear()),
      summary: 'Brief one-line overview of what you built.',
      description: '',
      imageUrl: '',
      galleryUrls: [],
      techStack: ['React', 'TypeScript'],
      liveUrl: '',
      repoUrl: '',
      featured: false,
      visible: true,
    };
    onDraftChange({ ...draft, projects: [newItem, ...draft.projects] });
  };

  const updateSkill = (id: string, patch: Partial<SkillItem>) =>
    onDraftChange({
      ...draft,
      skills: draft.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });

  const addSkill = () => {
    onDraftChange({
      ...draft,
      skills: [
        ...draft.skills,
        {
          id: makeId('sk'),
          name: 'New Skill',
          category: 'General',
          level: 85,
          note: '',
          visible: true,
        },
      ],
    });
  };

  const updateLink = (id: string, patch: Partial<ContactLinkItem>) =>
    onDraftChange({
      ...draft,
      contactLinks: draft.contactLinks.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });

  const addLink = (type: ContactLinkType = 'custom') => {
    const meta = CONTACT_TYPES.find((t) => t.value === type) ?? CONTACT_TYPES[CONTACT_TYPES.length - 1];
    onDraftChange({
      ...draft,
      contactLinks: [
        ...draft.contactLinks,
        {
          id: makeId('cl'),
          type,
          label: meta.label,
          value: '',
          url: '',
          visible: true,
        },
      ],
    });
  };

  const inputStyle = {
    borderColor: 'var(--pt-border)',
    color: 'var(--pt-text)',
  };

  return (
    <div className="pt-canvas min-h-screen flex flex-col">
      {/* Studio Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--pt-bg) 92%, transparent)',
          borderColor: 'var(--pt-border)',
        }}
      >
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-base sm:text-lg font-semibold truncate">
              Customize Studio
            </span>
            {hasUnsavedChanges && (
              <span className="text-xs font-medium" style={{ color: 'var(--pt-accent)' }}>
                Unsaved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPreview}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border pt-btn-radius pt-border hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preview</span>
            </button>

            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={() => onDraftChange(savedConfig)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border pt-btn-radius pt-border hover:opacity-80 cursor-pointer whitespace-nowrap"
              >
                Discard
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>

            <button
              type="button"
              onClick={() => onTokenChange(null)}
              aria-label="Lock studio"
              title="Lock studio"
              className="inline-flex items-center justify-center w-9 h-9 border pt-btn-radius pt-border hover:opacity-80 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            role="status"
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium border pt-btn-radius pt-surface"
            style={{
              borderColor: notice.kind === 'success' ? 'var(--pt-accent)' : '#ef4444',
              color: notice.kind === 'success' ? 'var(--pt-text)' : '#ef4444',
            }}
          >
            {notice.kind === 'success' && <Check className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        </div>
      )}

      {/* Main Studio Shell */}
      <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-8 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <nav
          aria-label="Studio sections"
          className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 lg:sticky lg:top-24"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium pt-btn-radius transition-colors cursor-pointer whitespace-nowrap shrink-0 text-left"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--pt-surface)',
                        color: 'var(--pt-accent)',
                        border: '1px solid var(--pt-border)',
                      }
                    : { color: 'var(--pt-muted)', border: '1px solid transparent' }
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="font-mono-data text-xs" style={{ color: 'var(--pt-accent)' }}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Panel */}
        <div className="lg:col-span-9 space-y-6">
          {/* IDENTITY TAB */}
          {activeTab === 'identity' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold">Identity & Hero</h2>
                <p className="text-xs pt-text-muted mt-1">
                  Customize your developer name, headline, hero image, stats, and about story.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Developer / Brand Name</span>
                  <input
                    type="text"
                    value={draft.identity.brandName}
                    onChange={(e) => updateIdentity({ brandName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Full Name</span>
                  <input
                    type="text"
                    value={draft.identity.fullName}
                    onChange={(e) => updateIdentity({ fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium pt-text-muted">Role / Subtitle Kicker</span>
                <input
                  type="text"
                  value={draft.identity.roleLabel}
                  onChange={(e) => updateIdentity({ roleLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                  style={inputStyle}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium pt-text-muted">Hero Headline</span>
                <input
                  type="text"
                  value={draft.identity.headline}
                  onChange={(e) => updateIdentity({ headline: e.target.value })}
                  className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                  style={inputStyle}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium pt-text-muted">Hero Intro Copy</span>
                <textarea
                  rows={3}
                  value={draft.identity.subheadline}
                  onChange={(e) => updateIdentity({ subheadline: e.target.value })}
                  className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                  style={inputStyle}
                />
              </label>

              <ImagePickerField
                label="Hero Image"
                value={draft.identity.heroImageUrl}
                onChange={(url) => updateIdentity({ heroImageUrl: url })}
                token={token}
                mediaAssets={mediaAssets}
                onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Primary Button Label</span>
                  <input
                    type="text"
                    value={draft.identity.primaryCtaLabel}
                    onChange={(e) => updateIdentity({ primaryCtaLabel: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Primary Button Target</span>
                  <input
                    type="text"
                    value={draft.identity.primaryCtaTarget}
                    onChange={(e) => updateIdentity({ primaryCtaTarget: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Secondary Link Label</span>
                  <input
                    type="text"
                    value={draft.identity.secondaryCtaLabel}
                    onChange={(e) => updateIdentity({ secondaryCtaLabel: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Secondary Link Target</span>
                  <input
                    type="text"
                    value={draft.identity.secondaryCtaTarget}
                    onChange={(e) => updateIdentity({ secondaryCtaTarget: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
              </div>

              <div className="pt-6 border-t pt-border space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold">Highlight Stats</h3>
                  <button
                    type="button"
                    onClick={() =>
                      onDraftChange({
                        ...draft,
                        stats: [...draft.stats, { id: makeId('st'), value: '10+', label: 'Metric' }],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 border pt-btn-radius pt-border cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draft.stats.map((st) => (
                    <div key={st.id} className="flex items-center gap-2.5">
                      <input
                        type="text"
                        value={st.value}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            stats: draft.stats.map((x) =>
                              x.id === st.id ? { ...x, value: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="25+"
                        className="w-28 px-3 py-2 text-sm border pt-btn-radius bg-transparent font-mono-data"
                        style={inputStyle}
                      />
                      <input
                        type="text"
                        value={st.label}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            stats: draft.stats.map((x) =>
                              x.id === st.id ? { ...x, label: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Label"
                        className="flex-1 min-w-0 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onDraftChange({
                            ...draft,
                            stats: draft.stats.filter((x) => x.id !== st.id),
                          })
                        }
                        className="p-2 pt-text-muted hover:text-red-400 cursor-pointer"
                        aria-label="Remove stat"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t pt-border space-y-4">
                <h3 className="font-display text-base font-semibold">About Section</h3>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">About Heading</span>
                  <input
                    type="text"
                    value={draft.identity.aboutTitle}
                    onChange={(e) => updateIdentity({ aboutTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Biography</span>
                  <textarea
                    rows={4}
                    value={draft.identity.aboutBio}
                    onChange={(e) => updateIdentity({ aboutBio: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
                <ImagePickerField
                  label="About Image"
                  value={draft.identity.aboutImageUrl}
                  onChange={(url) => updateIdentity({ aboutImageUrl: url })}
                  token={token}
                  mediaAssets={mediaAssets}
                  onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
                />
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">
                    Key Highlights (one per line)
                  </span>
                  <textarea
                    rows={3}
                    value={draft.identity.aboutHighlights.join('\n')}
                    onChange={(e) =>
                      updateIdentity({
                        aboutHighlights: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>
              </div>

              <div className="pt-6 border-t pt-border space-y-4">
                <h3 className="font-display text-base font-semibold">Section Copy & Footer</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium pt-text-muted">Projects Heading</span>
                    <input
                      type="text"
                      value={draft.identity.projectsTitle}
                      onChange={(e) => updateIdentity({ projectsTitle: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium pt-text-muted">Skills Heading</span>
                    <input
                      type="text"
                      value={draft.identity.skillsTitle}
                      onChange={(e) => updateIdentity({ skillsTitle: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium pt-text-muted">Contact Heading</span>
                    <input
                      type="text"
                      value={draft.identity.contactTitle}
                      onChange={(e) => updateIdentity({ contactTitle: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium pt-text-muted">Footer Copyright Note</span>
                    <input
                      type="text"
                      value={draft.identity.footerNote}
                      onChange={(e) => updateIdentity({ footerNote: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* APPEARANCE TAB */}
          {activeTab === 'appearance' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold">Theme & Colors</h2>
                <p className="text-xs pt-text-muted mt-1">
                  Switch presets or dial in any exact hex color, typography pairing, and corner style.
                </p>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs font-medium pt-text-muted">Presets</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {THEME_PRESETS.map((preset) => {
                    const active = draft.theme.presetName === preset.name;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateTheme({
                            mode: preset.mode,
                            presetName: preset.name,
                            colors: { ...preset.colors },
                            fontPairing: preset.fontPairing,
                            ambience: preset.ambience,
                          })
                        }
                        className="p-3.5 border pt-btn-radius text-left space-y-3 cursor-pointer transition-opacity hover:opacity-90"
                        style={{
                          borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">{preset.name}</span>
                          <span className="text-xs pt-text-muted capitalize">{preset.mode}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {[
                            preset.colors.background,
                            preset.colors.surface,
                            preset.colors.text,
                            preset.colors.accent,
                          ].map((hex, i) => (
                            <span
                              key={i}
                              className="w-6 h-4 rounded-sm border border-white/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t pt-border space-y-3">
                <span className="text-xs font-medium pt-text-muted">Custom Palette</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {(
                    [
                      ['background', 'Canvas'],
                      ['surface', 'Surface'],
                      ['text', 'Primary Text'],
                      ['muted', 'Muted Text'],
                      ['border', 'Border'],
                      ['accent', 'Accent'],
                      ['secondaryAccent', 'Wave Secondary'],
                      ['accentText', 'Accent Text'],
                    ] as const
                  ).map(([key, label]) => {
                    const colorValue =
                      draft.theme.colors[key] || (key === 'secondaryAccent' ? '#8b5cf6' : '#00e5ff');
                    return (
                    <label key={key} className="space-y-1.5 block">
                      <span className="text-xs pt-text-muted">{label}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={colorValue}
                          onChange={(e) => updateColors({ [key]: e.target.value })}
                          className="w-9 h-9 p-0.5 rounded border pt-border bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={colorValue}
                          onChange={(e) => updateColors({ [key]: e.target.value })}
                          className="w-full min-w-0 px-2 py-1.5 text-xs font-mono-data border pt-btn-radius bg-transparent"
                          style={inputStyle}
                        />
                      </div>
                    </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t pt-border grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <span className="text-xs font-medium pt-text-muted">Font Pairing</span>
                  <div className="space-y-2">
                    {FONT_PAIRINGS.map((font) => {
                      const active = draft.theme.fontPairing === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          onClick={() => updateTheme({ fontPairing: font.id as FontPairingId })}
                          className="w-full p-3 border pt-btn-radius text-left cursor-pointer"
                          style={{
                            borderColor: active ? 'var(--pt-accent)' : 'var(--pt-border)',
                          }}
                        >
                          <div className="text-sm font-medium">{font.name}</div>
                          <div className="text-xs pt-text-muted mt-0.5">{font.previewText}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="space-y-2">
                    <span className="text-xs font-medium pt-text-muted">Color Mode</span>
                    <div className="flex gap-2">
                      {(['dark', 'light'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateTheme({ mode: m })}
                          className="flex-1 py-2 text-xs font-medium border pt-btn-radius capitalize cursor-pointer"
                          style={
                            draft.theme.mode === m
                              ? {
                                  backgroundColor: 'var(--pt-accent)',
                                  color: 'var(--pt-accent-text)',
                                  borderColor: 'var(--pt-accent)',
                                }
                              : inputStyle
                          }
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-medium pt-text-muted">Corner Radius</span>
                    <div className="flex gap-2">
                      {(['sharp', 'balanced', 'soft'] as RadiusPreset[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => updateTheme({ radiusPreset: r })}
                          className="flex-1 py-2 text-xs font-medium border pt-btn-radius capitalize cursor-pointer"
                          style={
                            draft.theme.radiusPreset === r
                              ? {
                                  backgroundColor: 'var(--pt-accent)',
                                  color: 'var(--pt-accent-text)',
                                  borderColor: 'var(--pt-accent)',
                                }
                              : inputStyle
                          }
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-medium pt-text-muted">Background Texture</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['solid', 'grid', 'radial', 'grain'] as AmbiencePreset[]).map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => updateTheme({ ambience: a })}
                          className="py-2 text-xs font-medium border pt-btn-radius capitalize cursor-pointer"
                          style={
                            draft.theme.ambience === a
                              ? {
                                  backgroundColor: 'var(--pt-accent)',
                                  color: 'var(--pt-accent-text)',
                                  borderColor: 'var(--pt-accent)',
                                }
                              : inputStyle
                          }
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MOTION TAB */}
          {activeTab === 'motion' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold">Animations & Motion</h2>
                <p className="text-xs pt-text-muted mt-1">
                  Control page transitions, hero image movement, marquee ribbon, and pointer effects.
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium pt-text-muted">Animation Style</span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      ['editorial', 'Editorial'],
                      ['spring', 'Spring'],
                      ['minimal', 'Minimal'],
                      ['kinetic', 'Kinetic'],
                      ['none', 'None'],
                    ] as Array<[MotionPreset, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateMotion({ preset: val })}
                      className="py-2.5 text-xs font-medium border pt-btn-radius cursor-pointer"
                      style={
                        draft.motion.preset === val
                          ? {
                              backgroundColor: 'var(--pt-accent)',
                              color: 'var(--pt-accent-text)',
                              borderColor: 'var(--pt-accent)',
                            }
                          : inputStyle
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium pt-text-muted">Hero Image Motion</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['float', 'Gentle Float'],
                      ['zoom', 'Slow Zoom'],
                      ['tilt', 'Tilt Reveal'],
                      ['static', 'Static'],
                    ] as Array<[HeroImageMotion, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateMotion({ heroImageMotion: val })}
                      className="py-2.5 text-xs font-medium border pt-btn-radius cursor-pointer"
                      style={
                        draft.motion.heroImageMotion === val
                          ? {
                              backgroundColor: 'var(--pt-accent)',
                              color: 'var(--pt-accent-text)',
                              borderColor: 'var(--pt-accent)',
                            }
                          : inputStyle
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[var(--pt-border)] border-y pt-border">
                <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Scroll Reveal Animations</div>
                    <div className="text-xs pt-text-muted">Fade and lift sections smoothly as they enter view.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.motion.scrollReveal}
                    onChange={(e) => updateMotion({ scrollReveal: e.target.checked })}
                    className="w-4 h-4 accent-[var(--pt-accent)]"
                  />
                </label>

                <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Pointer Spotlight Glow</div>
                    <div className="text-xs pt-text-muted">Subtle ambient radial glow following cursor motion.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.motion.cursorSpotlight}
                    onChange={(e) => updateMotion({ cursorSpotlight: e.target.checked })}
                    className="w-4 h-4 accent-[var(--pt-accent)]"
                  />
                </label>

                <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Animated Marquee Ribbon</div>
                    <div className="text-xs pt-text-muted">Scrolling editorial band between Hero and Selected Work.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.motion.marqueeEnabled}
                    onChange={(e) => updateMotion({ marqueeEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--pt-accent)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">Marquee Text</span>
                  <input
                    type="text"
                    value={draft.motion.marqueeText}
                    onChange={(e) => updateMotion({ marqueeText: e.target.value })}
                    className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                    style={inputStyle}
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium pt-text-muted">
                    Marquee Loop Speed ({draft.motion.marqueeSpeed}s)
                  </span>
                  <input
                    type="range"
                    min={12}
                    max={60}
                    value={draft.motion.marqueeSpeed}
                    onChange={(e) => updateMotion({ marqueeSpeed: Number(e.target.value) })}
                    className="w-full mt-2 accent-[var(--pt-accent)]"
                  />
                </label>
              </div>

              {/* 3D Neon Wave Settings */}
              {(() => {
                const wave = draft.motion.wave3d ?? {
                  enabled: true,
                  speed: 1.0,
                  intensity: 1.15,
                  particles: true,
                  wireframe: true,
                };
                const patchWave = (patch: Partial<typeof wave>) =>
                  updateMotion({ wave3d: { ...wave, ...patch } });

                return (
                  <div className="pt-6 border-t pt-border space-y-4">
                    <div>
                      <h3 className="font-display text-base font-semibold">3D Neon Wave Background</h3>
                      <p className="text-xs pt-text-muted mt-0.5">
                        Configure the interactive WebGL neon wave mesh, crest wireframe, and photon particles.
                      </p>
                    </div>

                    <div className="divide-y divide-[var(--pt-border)] border-y pt-border">
                      <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                        <div>
                          <div className="text-sm font-medium">Enable 3D Neon Wave</div>
                          <div className="text-xs pt-text-muted">Live Three.js wave responding to page tabs and pointer motion.</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={wave.enabled}
                          onChange={(e) => patchWave({ enabled: e.target.checked })}
                          className="w-4 h-4 accent-[var(--pt-accent)]"
                        />
                      </label>

                      <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                        <div>
                          <div className="text-sm font-medium">Wireframe Horizon Ridge</div>
                          <div className="text-xs pt-text-muted">Secondary glowing mesh floating above the main wave plane.</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={wave.wireframe}
                          onChange={(e) => patchWave({ wireframe: e.target.checked })}
                          className="w-4 h-4 accent-[var(--pt-accent)]"
                        />
                      </label>

                      <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                        <div>
                          <div className="text-sm font-medium">Floating Photon Particles</div>
                          <div className="text-xs pt-text-muted">Drifting ambient particles tinted by your primary accent color.</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={wave.particles}
                          onChange={(e) => patchWave({ particles: e.target.checked })}
                          className="w-4 h-4 accent-[var(--pt-accent)]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="space-y-1.5 block">
                        <span className="text-xs font-medium pt-text-muted">
                          Wave Speed ({wave.speed.toFixed(1)}x)
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={2.4}
                          step={0.1}
                          value={wave.speed}
                          onChange={(e) => patchWave({ speed: Number(e.target.value) })}
                          className="w-full mt-2 accent-[var(--pt-accent)]"
                        />
                      </label>

                      <label className="space-y-1.5 block">
                        <span className="text-xs font-medium pt-text-muted">
                          Wave Height ({wave.intensity.toFixed(2)})
                        </span>
                        <input
                          type="range"
                          min={0.3}
                          max={2.2}
                          step={0.05}
                          value={wave.intensity}
                          onChange={(e) => patchWave({ intensity: Number(e.target.value) })}
                          className="w-full mt-2 accent-[var(--pt-accent)]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* SECTIONS VISIBILITY TAB */}
          {activeTab === 'sections' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold">Section Visibility</h2>
                <p className="text-xs pt-text-muted mt-1">
                  Turn any portfolio section on or off whenever you want.
                </p>
              </div>

              <div className="divide-y divide-[var(--pt-border)]">
                {(
                  [
                    ['showStats', 'Hero Highlight Stats', 'Four-column numeric row under the hero split'],
                    ['showMarquee', 'Marquee Divider', 'Animated ribbon between hero and projects'],
                    ['showProjects', 'Selected Work / Projects', 'Bento showcase grid with lightbox modal'],
                    ['showSkills', 'Skills & Stack', 'Categorized capability index'],
                    ['showAbout', 'About Section', 'Photo, biography, and numbered highlights'],
                    ['showContactLinks', 'Public Contact Links', 'Shows only links enabled inside the Links tab'],
                    ['showContactForm', 'Contact Inquiry Form', 'Visitor message form saved to your Studio Inbox'],
                  ] as const
                ).map(([key, title, desc]) => (
                  <label key={key} className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <div className="text-sm font-medium">{title}</div>
                      <div className="text-xs pt-text-muted">{desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.sections[key]}
                      onChange={(e) => updateSections({ [key]: e.target.checked })}
                      className="w-4 h-4 accent-[var(--pt-accent)]"
                    />
                  </label>
                ))}

                <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Skill Proficiency Bars</div>
                    <div className="text-xs pt-text-muted">Show percentage indicators next to each skill</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.identity.showSkillMeters}
                    onChange={(e) => updateIdentity({ showSkillMeters: e.target.checked })}
                    className="w-4 h-4 accent-[var(--pt-accent)]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold">Projects</h2>
                  <p className="text-xs pt-text-muted mt-0.5">
                    Add work items, upload images, toggle featured wide cards, and reorder.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addProject}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Project</span>
                </button>
              </div>

              {draft.projects.map((project, idx) => (
                <div key={project.id} className="border pt-card-radius pt-surface p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b pt-border">
                    <span className="font-display font-semibold text-base">{project.title || 'Untitled Project'}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateProject(project.id, { featured: !project.featured })}
                        className="px-2.5 py-1 text-xs border pt-btn-radius cursor-pointer"
                        style={
                          project.featured
                            ? {
                                backgroundColor: 'var(--pt-accent)',
                                color: 'var(--pt-accent-text)',
                                borderColor: 'var(--pt-accent)',
                              }
                            : inputStyle
                        }
                      >
                        {project.featured ? 'Featured' : 'Standard'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateProject(project.id, { visible: !project.visible })}
                        className="p-1.5 border pt-btn-radius pt-border cursor-pointer"
                        title={project.visible ? 'Hide project' : 'Show project'}
                      >
                        {project.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveProject(idx, -1)}
                        className="p-1.5 border pt-btn-radius pt-border disabled:opacity-30 cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.projects.length - 1}
                        onClick={() => moveProject(idx, 1)}
                        className="p-1.5 border pt-btn-radius pt-border disabled:opacity-30 cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDraftChange({
                            ...draft,
                            projects: draft.projects.filter((p) => p.id !== project.id),
                          })
                        }
                        className="p-1.5 border pt-btn-radius pt-border hover:text-red-400 cursor-pointer"
                        aria-label="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1 block sm:col-span-1">
                      <span className="text-xs pt-text-muted">Title</span>
                      <input
                        type="text"
                        value={project.title}
                        onChange={(e) => updateProject(project.id, { title: e.target.value })}
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Category</span>
                      <input
                        type="text"
                        value={project.category}
                        onChange={(e) => updateProject(project.id, { category: e.target.value })}
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Year</span>
                      <input
                        type="text"
                        value={project.year}
                        onChange={(e) => updateProject(project.id, { year: e.target.value })}
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent font-mono-data"
                        style={inputStyle}
                      />
                    </label>
                  </div>

                  <label className="space-y-1 block">
                    <span className="text-xs pt-text-muted">Short Summary</span>
                    <input
                      type="text"
                      value={project.summary}
                      onChange={(e) => updateProject(project.id, { summary: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-xs pt-text-muted">Full Description (Lightbox)</span>
                    <textarea
                      rows={3}
                      value={project.description}
                      onChange={(e) => updateProject(project.id, { description: e.target.value })}
                      className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </label>

                  <ImagePickerField
                    label="Cover Image"
                    value={project.imageUrl}
                    onChange={(url) => updateProject(project.id, { imageUrl: url })}
                    token={token}
                    mediaAssets={mediaAssets}
                    onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Stack (comma separated)</span>
                      <input
                        type="text"
                        value={project.techStack.join(', ')}
                        onChange={(e) =>
                          updateProject(project.id, {
                            techStack: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Live URL (optional)</span>
                      <input
                        type="text"
                        value={project.liveUrl}
                        onChange={(e) => updateProject(project.id, { liveUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Repository URL (optional)</span>
                      <input
                        type="text"
                        value={project.repoUrl}
                        onChange={(e) => updateProject(project.id, { repoUrl: e.target.value })}
                        placeholder="https://github.com/..."
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SKILLS TAB */}
          {activeTab === 'skills' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold">Skills & Stack</h2>
                  <p className="text-xs pt-text-muted mt-0.5">
                    Add as many skills and categories as you want, or hide individual items.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addSkill}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Skill</span>
                </button>
              </div>

              <div className="space-y-3">
                {draft.skills.map((skill) => (
                  <div
                    key={skill.id}
                    className="p-4 border pt-btn-radius space-y-3"
                    style={{ borderColor: 'var(--pt-border)' }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <input
                        type="text"
                        value={skill.name}
                        onChange={(e) => updateSkill(skill.id, { name: e.target.value })}
                        placeholder="Skill name"
                        className="sm:col-span-4 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                      <input
                        type="text"
                        value={skill.category}
                        onChange={(e) => updateSkill(skill.id, { category: e.target.value })}
                        placeholder="Category"
                        className="sm:col-span-3 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <input
                          type="range"
                          min={5}
                          max={100}
                          value={skill.level}
                          onChange={(e) => updateSkill(skill.id, { level: Number(e.target.value) })}
                          className="flex-1 accent-[var(--pt-accent)]"
                        />
                        <span className="text-xs font-mono-data w-9 text-right">{skill.level}%</span>
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateSkill(skill.id, { visible: !skill.visible })}
                          className="p-2 border pt-btn-radius pt-border cursor-pointer"
                          title={skill.visible ? 'Hide' : 'Show'}
                        >
                          {skill.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDraftChange({
                              ...draft,
                              skills: draft.skills.filter((s) => s.id !== skill.id),
                            })
                          }
                          className="p-2 border pt-btn-radius pt-border hover:text-red-400 cursor-pointer"
                          aria-label="Remove skill"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={skill.note}
                      onChange={(e) => updateSkill(skill.id, { note: e.target.value })}
                      placeholder="Short note (optional)"
                      className="w-full px-3 py-1.5 text-xs border pt-btn-radius bg-transparent"
                      style={inputStyle}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONTACT LINKS / NUMBERS / EMAILS TAB */}
          {activeTab === 'links' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold">Links, Numbers & Email</h2>
                  <p className="text-xs pt-text-muted mt-0.5">
                    Add only the contact channels you want to share. Hidden or empty items never appear publicly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addLink('custom')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Link</span>
                </button>
              </div>

              <div className="space-y-3">
                {draft.contactLinks.map((link) => {
                  const meta =
                    CONTACT_TYPES.find((t) => t.value === link.type) ??
                    CONTACT_TYPES[CONTACT_TYPES.length - 1];
                  return (
                    <div
                      key={link.id}
                      className="p-4 border pt-btn-radius space-y-3"
                      style={{ borderColor: 'var(--pt-border)' }}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <select
                          value={link.type}
                          onChange={(e) => {
                            const nextType = e.target.value as ContactLinkType;
                            const nextMeta = CONTACT_TYPES.find((t) => t.value === nextType);
                            updateLink(link.id, {
                              type: nextType,
                              label: nextMeta ? nextMeta.label : link.label,
                            });
                          }}
                          className="sm:col-span-3 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                          style={inputStyle}
                        >
                          {CONTACT_TYPES.map((t) => (
                            <option key={t.value} value={t.value} className="bg-zinc-900 text-zinc-100">
                              {t.label}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => updateLink(link.id, { label: e.target.value })}
                          placeholder="Label"
                          className="sm:col-span-3 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                          style={inputStyle}
                        />

                        <input
                          type="text"
                          value={link.value}
                          onChange={(e) => updateLink(link.id, { value: e.target.value })}
                          placeholder={meta.placeholder}
                          className="sm:col-span-4 px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                          style={inputStyle}
                        />

                        <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateLink(link.id, { visible: !link.visible })}
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs border pt-btn-radius cursor-pointer whitespace-nowrap"
                            style={
                              link.visible
                                ? {
                                    backgroundColor: 'var(--pt-accent)',
                                    color: 'var(--pt-accent-text)',
                                    borderColor: 'var(--pt-accent)',
                                  }
                                : inputStyle
                            }
                          >
                            {link.visible ? 'Shown' : 'Hidden'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDraftChange({
                                ...draft,
                                contactLinks: draft.contactLinks.filter((l) => l.id !== link.id),
                              })
                            }
                            className="p-2 border pt-btn-radius pt-border hover:text-red-400 cursor-pointer"
                            aria-label="Delete link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={link.url}
                        onChange={(e) => updateLink(link.id, { url: e.target.value })}
                        placeholder="Optional custom URL override (auto-generated for email, phone, WhatsApp, Telegram)"
                        className="w-full px-3 py-1.5 text-xs border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MEDIA LIBRARY TAB */}
          {activeTab === 'media' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold">Media Library</h2>
                  <p className="text-xs pt-text-muted mt-0.5">
                    Uploaded images are stored directly in MongoDB (or local preview storage) so they survive cloud restarts.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => mediaFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload Image'}</span>
                  </button>
                  <input
                    ref={mediaFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => handleMediaFileUpload(e.target.files?.[0])}
                  />
                </div>
              </div>

              {mediaAssets.length === 0 ? (
                <div className="py-12 text-center border pt-btn-radius border-dashed pt-border">
                  <p className="text-sm pt-text-muted">No uploaded images yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {mediaAssets.map((asset) => (
                    <div key={asset.id} className="border pt-btn-radius overflow-hidden pt-border">
                      <div className="aspect-[4/3] overflow-hidden">
                        <ResilientImage
                          src={asset.url}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate">{asset.name}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await removeMediaAsset(token, asset.id);
                            setMediaAssets((prev) => prev.filter((a) => a.id !== asset.id));
                            showToast('success', 'Image deleted.');
                          }}
                          className="pt-text-muted hover:text-red-400 cursor-pointer shrink-0"
                          aria-label="Delete image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* INBOX TAB */}
          {activeTab === 'inbox' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">Messages Inbox</h2>
                <p className="text-xs pt-text-muted mt-0.5">
                  Inquiries sent from your public contact form.
                </p>
              </div>

              {messages.length === 0 ? (
                <div className="py-12 text-center border pt-btn-radius border-dashed pt-border">
                  <p className="text-sm pt-text-muted">No messages yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-4 border pt-btn-radius space-y-2.5"
                      style={{
                        borderColor: msg.read ? 'var(--pt-border)' : 'var(--pt-accent)',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">
                            {msg.name} <span className="font-normal pt-text-muted">· {msg.email}</span>
                          </div>
                          <div className="text-xs pt-text-muted mt-0.5">
                            {msg.subject || 'No subject'} ·{' '}
                            {new Date(msg.createdAt).toLocaleString()}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await setMessageRead(token, msg.id, !msg.read);
                              setMessages((prev) =>
                                prev.map((m) => (m.id === msg.id ? { ...m, read: !m.read } : m)),
                              );
                            }}
                            className="px-2.5 py-1 text-xs border pt-btn-radius pt-border cursor-pointer"
                          >
                            {msg.read ? 'Mark Unread' : 'Mark Read'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeMessage(token, msg.id);
                              setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                            }}
                            className="p-1.5 border pt-btn-radius pt-border hover:text-red-400 cursor-pointer"
                            aria-label="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm pt-text-muted whitespace-pre-line leading-relaxed">
                        {msg.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SYSTEM & DATABASE TAB */}
          {activeTab === 'system' && (
            <div className="border pt-card-radius pt-surface p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold">Database, Access & Backup</h2>
                <p className="text-xs pt-text-muted mt-1">
                  Connect MongoDB via your hosting dashboard environment variable (`MONGODB_URI`).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 border pt-btn-radius pt-border space-y-1">
                  <div className="text-xs pt-text-muted">Active Storage Engine</div>
                  <div className="text-sm font-semibold">
                    {fullStatus?.dbConnected
                      ? `MongoDB Connected (${fullStatus.dbName})`
                      : 'Local File Store (set MONGODB_URI in host env)'}
                  </div>
                </div>

                <div className="p-4 border pt-btn-radius pt-border space-y-1">
                  <div className="text-xs pt-text-muted">Secret Studio Path</div>
                  <div className="text-sm font-semibold font-mono-data">
                    /{fullStatus?.studioPath || 'studio-ntx'}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t pt-border space-y-3">
                <h3 className="font-display text-base font-semibold">Security</h3>
                {fullStatus?.envManaged ? (
                  <p className="text-xs pt-text-muted">
                    Access passcode is managed via the <span className="font-mono-data">ADMIN_PASSCODE</span> environment variable on your server.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await changeStudioPassword(token, currentPwd, newPwd);
                        setCurrentPwd('');
                        setNewPwd('');
                        showToast('success', 'Password updated.');
                      } catch (err) {
                        showToast(
                          'error',
                          err instanceof Error ? err.message : 'Could not update password.',
                        );
                      }
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                  >
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">Current Password</span>
                      <input
                        type="password"
                        required
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-xs pt-text-muted">New Password</span>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className="w-full px-3 py-2 text-sm border pt-btn-radius bg-transparent"
                        style={inputStyle}
                      />
                    </label>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold pt-accent-btn cursor-pointer h-[38px]"
                    >
                      Update Password
                    </button>
                  </form>
                )}
              </div>

              <div className="pt-4 border-t pt-border space-y-3">
                <h3 className="font-display text-base font-semibold">Backup & Restore</h3>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border pt-btn-radius pt-border cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON Backup</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => importFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border pt-btn-radius pt-border cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import JSON Backup</span>
                  </button>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => handleImportJson(e.target.files?.[0])}
                  />

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border pt-btn-radius pt-border hover:text-red-400 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Defaults</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="px-3 py-2 text-xs font-semibold bg-red-600 text-white pt-btn-radius cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-2 text-xs border pt-btn-radius pt-border cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
