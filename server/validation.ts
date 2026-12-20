import { z } from 'zod';

const safeColorRegex = /^#[0-9a-fA-F]{3,8}$/;

export function isSafeUrl(value: string, allowContactSchemes = false): boolean {
  const trimmed = value.trim();
  if (trimmed === '') return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (trimmed.startsWith('#')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return true;
    if (allowContactSchemes && (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const safeWebUrl = z
  .string()
  .max(600)
  .refine((v) => isSafeUrl(v, false), { message: 'Must be an http(s), relative, or anchor URL' });

const safeContactUrl = z
  .string()
  .max(600)
  .refine((v) => isSafeUrl(v, true), { message: 'Invalid URL scheme' });

const safeImageUrl = z
  .string()
  .max(1000)
  .refine((v) => isSafeUrl(v, false), { message: 'Invalid image URL' });

const hexColor = z.string().regex(safeColorRegex, { message: 'Must be a valid hex color' });

export const portfolioConfigSchema = z.object({
  identity: z.object({
    brandName: z.string().min(1).max(60),
    fullName: z.string().min(1).max(80),
    roleLabel: z.string().max(120),
    headline: z.string().min(1).max(180),
    subheadline: z.string().max(600),
    primaryCtaLabel: z.string().min(1).max(40),
    primaryCtaTarget: safeContactUrl,
    secondaryCtaLabel: z.string().max(40),
    secondaryCtaTarget: safeContactUrl,
    heroImageUrl: safeImageUrl,
    heroImageAlt: z.string().max(200),
    projectsTitle: z.string().max(80),
    projectsSubtitle: z.string().max(260),
    skillsTitle: z.string().max(80),
    skillsSubtitle: z.string().max(260),
    showSkillMeters: z.boolean(),
    aboutTitle: z.string().max(80),
    aboutBio: z.string().max(1600),
    aboutImageUrl: safeImageUrl,
    aboutImageAlt: z.string().max(200),
    aboutHighlights: z.array(z.string().max(220)).max(10),
    contactTitle: z.string().max(80),
    contactSubtitle: z.string().max(260),
    footerNote: z.string().max(140),
  }),
  theme: z.object({
    mode: z.enum(['dark', 'light']),
    presetName: z.string().max(60),
    fontPairing: z.enum([
      'outfit-jakarta',
      'bricolage-dm',
      'playfair-manrope',
      'archivo-public',
    ]),
    radiusPreset: z.enum(['sharp', 'balanced', 'soft']),
    ambience: z.enum(['solid', 'grid', 'radial', 'grain']),
    colors: z.object({
      background: hexColor,
      surface: hexColor,
      text: hexColor,
      muted: hexColor,
      border: hexColor,
      accent: hexColor,
      accentText: hexColor,
      secondaryAccent: hexColor.optional(),
    }),
  }),
  motion: z.object({
    preset: z.enum(['editorial', 'spring', 'minimal', 'kinetic', 'none']),
    heroImageMotion: z.enum(['float', 'zoom', 'tilt', 'static']),
    scrollReveal: z.boolean(),
    marqueeEnabled: z.boolean(),
    marqueeText: z.string().max(220),
    marqueeSpeed: z.number().min(10).max(80),
    cursorSpotlight: z.boolean(),
    wave3d: z
      .object({
        enabled: z.boolean(),
        speed: z.number().min(0.1).max(3),
        intensity: z.number().min(0.2).max(2.5),
        particles: z.boolean(),
        wireframe: z.boolean(),
      })
      .optional(),
  }),
  sections: z.object({
    showStats: z.boolean(),
    showMarquee: z.boolean(),
    showProjects: z.boolean(),
    showSkills: z.boolean(),
    showAbout: z.boolean(),
    showContactLinks: z.boolean(),
    showContactForm: z.boolean(),
  }),
  stats: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        value: z.string().max(30),
        label: z.string().max(60),
      }),
    )
    .max(8),
  projects: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        title: z.string().min(1).max(100),
        category: z.string().max(50),
        year: z.string().max(16),
        summary: z.string().max(320),
        description: z.string().max(2400),
        imageUrl: safeImageUrl,
        galleryUrls: z.array(safeImageUrl).max(12),
        techStack: z.array(z.string().max(40)).max(12),
        liveUrl: safeWebUrl,
        repoUrl: safeWebUrl,
        featured: z.boolean(),
        visible: z.boolean(),
      }),
    )
    .max(40),
  skills: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        name: z.string().min(1).max(70),
        category: z.string().max(50),
        level: z.number().min(1).max(100),
        note: z.string().max(160),
        visible: z.boolean(),
      }),
    )
    .max(60),
  contactLinks: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        type: z.enum([
          'email',
          'phone',
          'whatsapp',
          'telegram',
          'github',
          'linkedin',
          'x',
          'youtube',
          'instagram',
          'website',
          'location',
          'custom',
        ]),
        label: z.string().min(1).max(60),
        value: z.string().max(200),
        url: safeContactUrl,
        visible: z.boolean(),
      }),
    )
    .max(30),
  updatedAt: z.string().max(60).optional(),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().max(140).optional().default(''),
  message: z.string().trim().min(5).max(3000),
});

export const passwordSchema = z.object({
  password: z.string().min(6).max(128),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(6).max(128),
});

export const mediaUploadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  dataUrl: z.string().min(20).max(6_000_000),
});
