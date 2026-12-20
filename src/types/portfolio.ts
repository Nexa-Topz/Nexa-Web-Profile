export type ThemeMode = 'dark' | 'light';

export type PortfolioPage = 'home' | 'work' | 'skills' | 'about' | 'contact';

export type FontPairingId =
  | 'outfit-jakarta'
  | 'bricolage-dm'
  | 'playfair-manrope'
  | 'archivo-public';

export type RadiusPreset = 'sharp' | 'balanced' | 'soft';

export type AmbiencePreset = 'solid' | 'grid' | 'radial' | 'grain';

export type MotionPreset =
  | 'editorial'
  | 'spring'
  | 'minimal'
  | 'kinetic'
  | 'none';

export type HeroImageMotion = 'float' | 'zoom' | 'tilt' | 'static';

export type ContactLinkType =
  | 'email'
  | 'phone'
  | 'whatsapp'
  | 'telegram'
  | 'github'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'instagram'
  | 'website'
  | 'location'
  | 'custom';

export interface ThemeColors {
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentText: string;
  secondaryAccent?: string;
}

export interface ThemeSettings {
  mode: ThemeMode;
  presetName: string;
  colors: ThemeColors;
  fontPairing: FontPairingId;
  radiusPreset: RadiusPreset;
  ambience: AmbiencePreset;
}

export interface Wave3DSettings {
  enabled: boolean;
  speed: number; // 0.2 - 2.5
  intensity: number; // 0.3 - 2.0
  particles: boolean;
  wireframe: boolean;
}

export interface MotionSettings {
  preset: MotionPreset;
  heroImageMotion: HeroImageMotion;
  scrollReveal: boolean;
  marqueeEnabled: boolean;
  marqueeText: string;
  marqueeSpeed: number; // seconds for full loop (12 - 60)
  cursorSpotlight: boolean;
  wave3d?: Wave3DSettings;
}

export interface SectionVisibility {
  showStats: boolean;
  showMarquee: boolean;
  showProjects: boolean;
  showSkills: boolean;
  showAbout: boolean;
  showContactLinks: boolean;
  showContactForm: boolean;
}

export interface StatItem {
  id: string;
  value: string;
  label: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  description: string;
  imageUrl: string;
  galleryUrls: string[];
  techStack: string[];
  liveUrl: string;
  repoUrl: string;
  featured: boolean;
  visible: boolean;
}

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  level: number; // 1 - 100
  note: string;
  visible: boolean;
}

export interface ContactLinkItem {
  id: string;
  type: ContactLinkType;
  label: string;
  value: string;
  url: string;
  visible: boolean;
}

export interface IdentitySettings {
  brandName: string;
  fullName: string;
  roleLabel: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaTarget: string;
  secondaryCtaLabel: string;
  secondaryCtaTarget: string;
  heroImageUrl: string;
  heroImageAlt: string;
  projectsTitle: string;
  projectsSubtitle: string;
  skillsTitle: string;
  skillsSubtitle: string;
  showSkillMeters: boolean;
  aboutTitle: string;
  aboutBio: string;
  aboutImageUrl: string;
  aboutImageAlt: string;
  aboutHighlights: string[];
  contactTitle: string;
  contactSubtitle: string;
  footerNote: string;
}

export interface PortfolioConfig {
  identity: IdentitySettings;
  theme: ThemeSettings;
  motion: MotionSettings;
  sections: SectionVisibility;
  stats: StatItem[];
  projects: ProjectItem[];
  skills: SkillItem[];
  contactLinks: ContactLinkItem[];
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export interface StudioStatus {
  configured: boolean;
  envManaged: boolean;
  dbEngine: 'mongodb' | 'local-file';
  dbConnected: boolean;
  dbName: string | null;
  studioPath: string;
}

export interface ThemePresetDefinition {
  id: string;
  name: string;
  mode: ThemeMode;
  colors: ThemeColors;
  fontPairing: FontPairingId;
  ambience: AmbiencePreset;
}

export interface FontPairingDefinition {
  id: FontPairingId;
  name: string;
  display: string;
  body: string;
  previewText: string;
}
