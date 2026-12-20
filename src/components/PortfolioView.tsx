import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderKanban,
  Github,
  Globe,
  Home,
  Instagram,
  Link as LinkIcon,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  UserRound,
  Wrench,
  X,
  Youtube,
} from 'lucide-react';
import { submitContactMessage } from '../lib/api.ts';
import { buildContactHref, safeHref } from '../lib/theme.ts';
import type {
  ContactLinkType,
  MotionPreset,
  PortfolioConfig,
  PortfolioPage,
  ProjectItem,
  Wave3DSettings,
} from '../types/portfolio.ts';
import { NeonWaveCanvas } from './NeonWaveCanvas.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import { TiltCard } from './TiltCard.tsx';

interface PortfolioViewProps {
  config: PortfolioConfig;
  activePage: PortfolioPage;
  onNavigatePage: (page: PortfolioPage) => void;
  onOpenSecretStudio: () => void;
  previewBanner?: {
    onBackToStudio: () => void;
  };
}

const DEFAULT_WAVE: Wave3DSettings = {
  enabled: true,
  speed: 1.0,
  intensity: 1.15,
  particles: true,
  wireframe: true,
};

function getTransition(preset: MotionPreset, reduced: boolean) {
  if (reduced || preset === 'none') {
    return { duration: 0 };
  }
  switch (preset) {
    case 'spring':
      return { type: 'spring' as const, stiffness: 260, damping: 26 };
    case 'minimal':
      return { duration: 0.25, ease: 'easeOut' as const };
    case 'kinetic':
      return { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const };
    case 'editorial':
    default:
      return { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const };
  }
}

function ContactIcon({ type }: { type: ContactLinkType }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (type) {
    case 'email':
      return <Mail className={cls} />;
    case 'phone':
      return <Phone className={cls} />;
    case 'whatsapp':
      return <MessageCircle className={cls} />;
    case 'telegram':
      return <Send className={cls} />;
    case 'github':
      return <Github className={cls} />;
    case 'linkedin':
      return <Linkedin className={cls} />;
    case 'youtube':
      return <Youtube className={cls} />;
    case 'instagram':
      return <Instagram className={cls} />;
    case 'website':
      return <Globe className={cls} />;
    case 'location':
      return <MapPin className={cls} />;
    case 'x':
    case 'custom':
    default:
      return <LinkIcon className={cls} />;
  }
}

export function PortfolioView({
  config,
  activePage,
  onNavigatePage,
  onOpenSecretStudio,
  previewBanner,
}: PortfolioViewProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSkillCategory, setSelectedSkillCategory] = useState<string>('All');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Contact form state
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [sending, setSending] = useState(false);
  const [formNotice, setFormNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Hidden triple-click trigger on the footer copyright text
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<number | null>(null);

  const visibleProjects = useMemo(
    () => config.projects.filter((p) => p.visible),
    [config.projects],
  );

  const categories = useMemo(() => {
    const uniq = new Set<string>();
    visibleProjects.forEach((p) => {
      if (p.category.trim()) uniq.add(p.category.trim());
    });
    return ['All', ...Array.from(uniq)];
  }, [visibleProjects]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return visibleProjects;
    return visibleProjects.filter((p) => p.category.trim() === selectedCategory);
  }, [visibleProjects, selectedCategory]);

  const visibleSkills = useMemo(
    () => config.skills.filter((s) => s.visible),
    [config.skills],
  );

  const skillCategories = useMemo(() => {
    const uniq = new Set<string>();
    visibleSkills.forEach((s) => {
      if (s.category.trim()) uniq.add(s.category.trim());
    });
    return ['All', ...Array.from(uniq)];
  }, [visibleSkills]);

  const groupedSkills = useMemo(() => {
    const map = new Map<string, typeof visibleSkills>();
    const list =
      selectedSkillCategory === 'All'
        ? visibleSkills
        : visibleSkills.filter((s) => (s.category.trim() || 'General') === selectedSkillCategory);
    list.forEach((skill) => {
      const cat = skill.category.trim() || 'General';
      const existing = map.get(cat) ?? [];
      existing.push(skill);
      map.set(cat, existing);
    });
    return Array.from(map.entries());
  }, [visibleSkills, selectedSkillCategory]);

  const visibleContactLinks = useMemo(
    () =>
      config.contactLinks.filter(
        (l) => l.visible && (l.value.trim().length > 0 || l.url.trim().length > 0),
      ),
    [config.contactLinks],
  );

  const showContactPage =
    (config.sections.showContactLinks && visibleContactLinks.length > 0) ||
    config.sections.showContactForm;

  const pageTabs = useMemo(() => {
    const list: Array<{ id: PortfolioPage; label: string; icon: typeof Home }> = [
      { id: 'home', label: 'Home', icon: Home },
    ];
    if (config.sections.showProjects && visibleProjects.length > 0) {
      list.push({ id: 'work', label: 'Work', icon: FolderKanban });
    }
    if (config.sections.showSkills && visibleSkills.length > 0) {
      list.push({ id: 'skills', label: 'Skills', icon: Wrench });
    }
    if (config.sections.showAbout) {
      list.push({ id: 'about', label: 'About', icon: UserRound });
    }
    if (showContactPage) {
      list.push({ id: 'contact', label: 'Contact', icon: Mail });
    }
    return list;
  }, [config.sections, visibleProjects.length, visibleSkills.length, showContactPage]);

  // Fallback to Home if a currently selected page gets hidden
  useEffect(() => {
    if (!pageTabs.some((t) => t.id === activePage)) {
      onNavigatePage('home');
    }
  }, [pageTabs, activePage, onNavigatePage]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeProject) {
        setActiveProject(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject]);

  const handleOpenProject = (project: ProjectItem) => {
    setActiveProject(project);
    setLightboxIndex(0);
  };

  const handleFooterTrigger = () => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      onOpenSecretStudio();
      return;
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickCountRef.current = 0;
    }, 900);
  };

  const handleCtaTarget = (rawTarget: string) => {
    const cleaned = rawTarget.trim().toLowerCase().replace(/^[/#]+/, '');
    if (cleaned === 'work' || cleaned === 'projects') {
      onNavigatePage('work');
      return;
    }
    if (cleaned === 'skills') {
      onNavigatePage('skills');
      return;
    }
    if (cleaned === 'about') {
      onNavigatePage('about');
      return;
    }
    if (cleaned === 'contact') {
      onNavigatePage('contact');
      return;
    }
    if (cleaned === 'home' || cleaned === 'top') {
      onNavigatePage('home');
      return;
    }
    const href = safeHref(rawTarget, true);
    if (href !== '#') {
      window.location.assign(href);
    }
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormNotice(null);
    setSending(true);
    try {
      await submitContactMessage(formState);
      setFormState({ name: '', email: '', subject: '', message: '' });
      setFormNotice({
        kind: 'success',
        text: 'Message received. Thanks for reaching out.',
      });
    } catch (err) {
      setFormNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to send your message right now.',
      });
    } finally {
      setSending(false);
    }
  };

  const waveSettings: Wave3DSettings = config.motion.wave3d ?? DEFAULT_WAVE;
  const motionEnabled = !reducedMotion && config.motion.preset !== 'none';
  const pageTransition = getTransition(config.motion.preset, reducedMotion);

  const heroImageClass =
    !motionEnabled || config.motion.heroImageMotion === 'static'
      ? ''
      : config.motion.heroImageMotion === 'float'
        ? 'pt-hero-float'
        : config.motion.heroImageMotion === 'zoom'
          ? 'pt-hero-zoom'
          : '';

  const lightboxImages = useMemo(() => {
    if (!activeProject) return [];
    const list = [activeProject.imageUrl, ...activeProject.galleryUrls].filter(
      (u) => u && u.trim().length > 0,
    );
    return Array.from(new Set(list));
  }, [activeProject]);

  const marqueePhrase = config.motion.marqueeText.trim() || config.identity.brandName;

  const secondaryColor = config.theme.colors.secondaryAccent || '#8b5cf6';

  const quickExploreCards: Array<{
    page: PortfolioPage;
    num: string;
    title: string;
    desc: string;
  }> = (
    [
      {
        page: 'work' as PortfolioPage,
        num: '01',
        title: 'Selected Work',
        desc: `${visibleProjects.length} showcase builds with galleries and stack details.`,
      },
      {
        page: 'skills' as PortfolioPage,
        num: '02',
        title: 'Skills & Stack',
        desc: `${visibleSkills.length} capabilities across frontend, backend, 3D, and cloud.`,
      },
      {
        page: 'about' as PortfolioPage,
        num: '03',
        title: 'Profile & Story',
        desc: `Background, principles, and workflow behind ${config.identity.brandName}.`,
      },
      {
        page: 'contact' as PortfolioPage,
        num: '04',
        title: 'Contact',
        desc: 'Start a conversation or send a direct project inquiry.',
      },
    ] satisfies Array<{ page: PortfolioPage; num: string; title: string; desc: string }>
  ).filter((c) => pageTabs.some((t) => t.id === c.page));

  return (
    <div className="pt-canvas relative min-h-screen flex flex-col">
      {/* Real-time 3D Neon Wave WebGL Background */}
      <NeonWaveCanvas
        background={config.theme.colors.background}
        primaryColor={config.theme.colors.accent}
        secondaryColor={secondaryColor}
        isDark={config.theme.mode === 'dark'}
        activePage={activePage}
        settings={waveSettings}
      />

      {/* Preview Mode Return Strip (only when owner previews edits from Studio) */}
      {previewBanner && (
        <div
          className="relative z-40 px-4 py-2 text-xs flex items-center justify-between gap-4 border-b pt-surface-nav"
        >
          <span className="pt-text-muted truncate">
            Live preview mode — unsaved edits reflect here.
          </span>
          <button
            type="button"
            onClick={previewBanner.onBackToStudio}
            className="px-3 py-1.5 font-medium pt-accent-btn whitespace-nowrap shrink-0 cursor-pointer"
          >
            Back to Studio
          </button>
        </div>
      )}

      {/* Desktop & Mobile Top Navigation Bar (Strict 3-Zone Contract, solid RGBA over WebGL) */}
      <header className="sticky top-0 z-30 border-b pt-surface-nav">
        <div className="max-w-[1220px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => onNavigatePage('home')}
            className="font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--pt-text)' }}
          >
            {config.identity.brandName}
          </button>

          {/* Zone 2: Clean single-line page navigation tabs (Desktop) */}
          <nav
            aria-label="Primary pages"
            className="hidden md:flex items-center gap-1"
          >
            {pageTabs.map((tab) => {
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigatePage(tab.id)}
                  className="relative px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  style={{ color: active ? 'var(--pt-text)' : 'var(--pt-muted)' }}
                >
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="activeNavUnderline"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute left-4 right-4 bottom-0 h-[2px]"
                      style={{
                        background: `linear-gradient(90deg, var(--pt-accent), var(--pt-accent-2))`,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigatePage(showContactPage ? 'contact' : 'work')}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold pt-accent-btn transition-transform duration-150 hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get in Touch
            </button>
          </div>
        </div>
      </header>

      {/* Main Page View Area with Smooth Multi-Page Transitions */}
      <main className="relative z-10 flex-1 pb-24 md:pb-12">
        <AnimatePresence mode="wait">
          {/* ================= PAGE: HOME ================= */}
          {activePage === 'home' && (
            <motion.div
              key="page-home"
              initial={motionEnabled ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={pageTransition}
            >
              <section className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-10 pb-10 lg:pt-16 lg:pb-14">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium pt-text-muted mb-5">
                      <span style={{ color: 'var(--pt-accent)' }}>{config.identity.fullName}</span>
                      {config.identity.roleLabel.trim() && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{config.identity.roleLabel}</span>
                        </>
                      )}
                    </div>

                    <h1
                      className="font-display font-semibold tracking-tight leading-[1.05] mb-6 pt-accent-gradient-text"
                      style={{
                        fontSize: 'clamp(2.35rem, 4.4vw, 4rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {config.identity.headline}
                    </h1>

                    <p className="text-base leading-relaxed pt-text-muted max-w-[54ch] mb-8">
                      {config.identity.subheadline}
                    </p>

                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleCtaTarget(config.identity.primaryCtaTarget)}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold pt-accent-btn transition-transform duration-150 hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{config.identity.primaryCtaLabel}</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>

                      {config.identity.secondaryCtaLabel.trim() && (
                        <button
                          type="button"
                          onClick={() => handleCtaTarget(config.identity.secondaryCtaTarget)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium border pt-btn-radius pt-surface transition-colors hover:border-[var(--pt-accent)] whitespace-nowrap shrink-0 cursor-pointer"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          <span>{config.identity.secondaryCtaLabel}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <TiltCard
                      maxTilt={6}
                      disabled={!motionEnabled}
                      className={`w-full h-full ${
                        config.motion.heroImageMotion === 'float' ? heroImageClass : ''
                      }`}
                    >
                      <div className="w-full h-full min-h-[280px] lg:min-h-[430px] aspect-[4/3] lg:aspect-auto overflow-hidden pt-neon-card">
                        <ResilientImage
                          src={config.identity.heroImageUrl}
                          alt={config.identity.heroImageAlt}
                          fallbackLabel={config.identity.brandName}
                          className={`w-full h-full object-cover ${
                            config.motion.heroImageMotion === 'zoom' ? heroImageClass : ''
                          }`}
                        />
                      </div>
                    </TiltCard>
                  </div>
                </div>

                {/* Full-width 4-column Stats Strip below Hero Split */}
                {config.sections.showStats && config.stats.length > 0 && (
                  <div
                    className="mt-12 lg:mt-16 pt-8 border-t grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8"
                    style={{ borderColor: 'var(--pt-border)' }}
                  >
                    {config.stats.map((stat) => (
                      <div key={stat.id} className="pt-neon-card p-5">
                        <div
                          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight font-mono-data"
                          style={{ color: 'var(--pt-accent)' }}
                        >
                          {stat.value}
                        </div>
                        <div className="text-xs sm:text-sm pt-text-muted mt-1">{stat.label}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Marquee Ribbon */}
              {config.sections.showMarquee && config.motion.marqueeEnabled && (
                <div
                  aria-hidden="true"
                  className="border-y overflow-hidden py-3.5 select-none pt-surface-nav"
                >
                  <div className="pt-marquee-track text-xs sm:text-sm font-medium pt-text-muted tracking-wide">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <span key={idx} className="whitespace-nowrap px-6 flex items-center gap-6">
                        <span>{marqueePhrase}</span>
                        <span style={{ color: 'var(--pt-accent)' }}>·</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Page Directory Cards */}
              {quickExploreCards.length > 0 && (
                <section className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-12 pb-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {quickExploreCards.map((card) => (
                      <TiltCard key={card.page} maxTilt={5} disabled={!motionEnabled}>
                        <button
                          type="button"
                          onClick={() => onNavigatePage(card.page)}
                          className="w-full h-full text-left p-5 pt-neon-card flex flex-col justify-between gap-5 cursor-pointer group"
                        >
                          <div className="space-y-2">
                            <div
                              className="text-xs font-mono-data"
                              style={{ color: 'var(--pt-accent)' }}
                            >
                              {card.num}
                            </div>
                            <h2 className="font-display text-lg font-semibold tracking-tight">
                              {card.title}
                            </h2>
                            <p className="text-xs pt-text-muted leading-relaxed">{card.desc}</p>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-medium pt-text-muted group-hover:text-[var(--pt-text)] transition-colors">
                            <span>Open page</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                          </div>
                        </button>
                      </TiltCard>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          )}

          {/* ================= PAGE: WORK / PROJECTS ================= */}
          {activePage === 'work' && (
            <motion.section
              key="page-work"
              initial={motionEnabled ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={pageTransition}
              className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-10 lg:pt-14 pb-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                  <div className="text-xs font-medium pt-text-muted mb-2">
                    Portfolio · Selected Projects
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight pt-accent-gradient-text">
                    {config.identity.projectsTitle}
                  </h1>
                  <p className="pt-text-muted text-sm sm:text-base mt-3 max-w-[58ch]">
                    {config.identity.projectsSubtitle}
                  </p>
                </div>

                {categories.length > 2 && (
                  <div
                    role="tablist"
                    aria-label="Filter projects by category"
                    className="inline-flex flex-wrap items-center gap-1 p-1 border pt-btn-radius pt-surface self-start md:self-auto"
                  >
                    {categories.map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCategory(cat)}
                          className="px-3.5 py-2 text-xs font-medium pt-btn-radius transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--pt-accent)',
                                  color: 'var(--pt-accent-text)',
                                }
                              : { color: 'var(--pt-muted)' }
                          }
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project, idx) => {
                  const isWide = selectedCategory === 'All' && project.featured && idx === 0;
                  return (
                    <TiltCard
                      key={project.id}
                      maxTilt={isWide ? 3 : 5}
                      disabled={!motionEnabled}
                      className={isWide ? 'md:col-span-2 lg:col-span-2' : ''}
                    >
                      <article className="group h-full flex flex-col overflow-hidden pt-neon-card">
                        <button
                          type="button"
                          onClick={() => handleOpenProject(project)}
                          className="text-left flex flex-col h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                        >
                          <div
                            className={`w-full overflow-hidden border-b pt-border ${
                              isWide ? 'aspect-[16/9]' : 'aspect-[4/3]'
                            }`}
                          >
                            <ResilientImage
                              src={project.imageUrl}
                              alt={project.title}
                              fallbackLabel={project.title}
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            />
                          </div>

                          <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2 text-xs pt-text-muted mb-2">
                                <span>{project.category || 'Project'}</span>
                                {project.year && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-data">{project.year}</span>
                                  </>
                                )}
                              </div>

                              <div className="flex items-start justify-between gap-3">
                                <h2 className="font-display text-xl font-semibold tracking-tight leading-snug">
                                  {project.title}
                                </h2>
                                <ArrowUpRight
                                  className="w-4 h-4 shrink-0 mt-1 opacity-70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                                  style={{ color: 'var(--pt-accent)' }}
                                />
                              </div>

                              <p className="text-sm pt-text-muted mt-2 leading-relaxed line-clamp-2">
                                {project.summary}
                              </p>
                            </div>

                            {project.techStack.length > 0 && (
                              <div className="pt-3 border-t pt-border text-xs pt-text-muted truncate">
                                {project.techStack.join(' · ')}
                              </div>
                            )}
                          </div>
                        </button>
                      </article>
                    </TiltCard>
                  );
                })}
              </div>
            </motion.section>
          )}

          {/* ================= PAGE: SKILLS ================= */}
          {activePage === 'skills' && (
            <motion.section
              key="page-skills"
              initial={motionEnabled ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={pageTransition}
              className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-10 lg:pt-14 pb-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                  <div className="text-xs font-medium pt-text-muted mb-2">
                    Expertise · Technical Stack
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight pt-accent-gradient-text">
                    {config.identity.skillsTitle}
                  </h1>
                  <p className="pt-text-muted text-sm sm:text-base mt-3 max-w-[58ch]">
                    {config.identity.skillsSubtitle}
                  </p>
                </div>

                {skillCategories.length > 2 && (
                  <div
                    role="tablist"
                    aria-label="Filter skills by category"
                    className="inline-flex flex-wrap items-center gap-1 p-1 border pt-btn-radius pt-surface self-start md:self-auto"
                  >
                    {skillCategories.map((cat) => {
                      const active = selectedSkillCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedSkillCategory(cat)}
                          className="px-3.5 py-2 text-xs font-medium pt-btn-radius transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--pt-accent)',
                                  color: 'var(--pt-accent-text)',
                                }
                              : { color: 'var(--pt-muted)' }
                          }
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {groupedSkills.map(([category, items], groupIndex) => (
                  <TiltCard key={category} maxTilt={4} disabled={!motionEnabled}>
                    <div className="h-full pt-neon-card p-6 space-y-5">
                      <div className="pb-3.5 border-b pt-border flex items-baseline justify-between gap-2">
                        <h2 className="font-display text-lg font-semibold tracking-tight">
                          {String(groupIndex + 1).padStart(2, '0')}. {category}
                        </h2>
                        <span className="text-xs font-mono-data" style={{ color: 'var(--pt-accent)' }}>
                          {items.length}
                        </span>
                      </div>

                      <div className="space-y-5">
                        {items.map((skill) => (
                          <div key={skill.id} className="space-y-2">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-sm font-medium">{skill.name}</span>
                              {config.identity.showSkillMeters && (
                                <span className="text-xs pt-text-muted font-mono-data">
                                  {skill.level}%
                                </span>
                              )}
                            </div>

                            {skill.note && (
                              <p className="text-xs pt-text-muted leading-relaxed">{skill.note}</p>
                            )}

                            {config.identity.showSkillMeters && (
                              <div
                                className="h-1.5 w-full overflow-hidden rounded-full"
                                style={{ backgroundColor: 'var(--pt-border)' }}
                              >
                                <motion.div
                                  initial={motionEnabled ? { scaleX: 0 } : { scaleX: 1 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                                  style={{
                                    width: `${Math.max(5, Math.min(100, skill.level))}%`,
                                    transformOrigin: 'left center',
                                    background: `linear-gradient(90deg, var(--pt-accent), var(--pt-accent-2))`,
                                  }}
                                  className="h-full rounded-full"
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </TiltCard>
                ))}
              </div>
            </motion.section>
          )}

          {/* ================= PAGE: ABOUT ================= */}
          {activePage === 'about' && (
            <motion.section
              key="page-about"
              initial={motionEnabled ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={pageTransition}
              className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-10 lg:pt-14 pb-8"
            >
              <div className="mb-8">
                <div className="text-xs font-medium pt-text-muted mb-2">
                  Profile · {config.identity.brandName}
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight pt-accent-gradient-text">
                  {config.identity.aboutTitle}
                </h1>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5">
                  <TiltCard maxTilt={5} disabled={!motionEnabled} className="h-full">
                    <div className="w-full h-full min-h-[280px] aspect-[4/3] lg:aspect-auto overflow-hidden pt-neon-card">
                      <ResilientImage
                        src={config.identity.aboutImageUrl}
                        alt={config.identity.aboutImageAlt}
                        fallbackLabel={config.identity.fullName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </TiltCard>
                </div>

                <div className="lg:col-span-7 pt-neon-card p-6 sm:p-8 flex flex-col justify-between gap-8">
                  <div className="space-y-6">
                    <p className="text-base sm:text-lg leading-relaxed pt-text-muted whitespace-pre-line">
                      {config.identity.aboutBio}
                    </p>

                    {config.identity.aboutHighlights.length > 0 && (
                      <ul className="space-y-3.5 border-t pt-border pt-6">
                        {config.identity.aboutHighlights.map((line, i) => (
                          <li key={i} className="flex items-start gap-3 text-sm sm:text-base">
                            <span
                              className="font-mono-data text-xs mt-1 shrink-0"
                              style={{ color: 'var(--pt-accent)' }}
                            >
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            <span className="leading-relaxed">{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-4 border-t pt-border">
                    {config.sections.showProjects && visibleProjects.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigatePage('work')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold pt-accent-btn cursor-pointer"
                      >
                        <span>View Projects</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    )}
                    {showContactPage && (
                      <button
                        type="button"
                        onClick={() => onNavigatePage('contact')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border pt-btn-radius pt-border hover:border-[var(--pt-accent)] cursor-pointer"
                      >
                        <span>Start a Conversation</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* ================= PAGE: CONTACT ================= */}
          {activePage === 'contact' && showContactPage && (
            <motion.section
              key="page-contact"
              initial={motionEnabled ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
              transition={pageTransition}
              className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-10 lg:pt-14 pb-8"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                <div className="lg:col-span-5 space-y-6">
                  <div>
                    <div className="text-xs font-medium pt-text-muted mb-2">
                      Direct · Connect
                    </div>
                    <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight pt-accent-gradient-text">
                      {config.identity.contactTitle}
                    </h1>
                    <p className="pt-text-muted text-sm sm:text-base mt-3 max-w-[46ch] leading-relaxed">
                      {config.identity.contactSubtitle}
                    </p>
                  </div>

                  {config.sections.showContactLinks && visibleContactLinks.length > 0 && (
                    <div className="pt-neon-card divide-y divide-[var(--pt-border)] overflow-hidden">
                      {visibleContactLinks.map((link) => {
                        const href = buildContactHref(link.type, link.value, link.url);
                        const isExternal = href.startsWith('http://') || href.startsWith('https://');
                        const displayVal = link.value.trim() || link.url.trim();
                        return (
                          <a
                            key={link.id}
                            href={href}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noopener noreferrer' : undefined}
                            className="flex items-center justify-between gap-4 px-5 py-4 group transition-colors hover:bg-white/[0.03]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span style={{ color: 'var(--pt-accent)' }}>
                                <ContactIcon type={link.type} />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs pt-text-muted">{link.label}</div>
                                <div className="text-sm font-medium truncate">{displayVal}</div>
                              </div>
                            </div>
                            <ArrowUpRight className="w-4 h-4 shrink-0 pt-text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                {config.sections.showContactForm && (
                  <form
                    onSubmit={handleSubmitForm}
                    className="lg:col-span-7 pt-neon-card p-6 sm:p-8 space-y-5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <label className="block space-y-2">
                        <span className="text-xs font-medium pt-text-muted">Your Name</span>
                        <input
                          type="text"
                          required
                          value={formState.name}
                          onChange={(e) =>
                            setFormState((s) => ({ ...s, name: e.target.value }))
                          }
                          placeholder="Full name"
                          className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
                          style={{
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-text)',
                          }}
                        />
                      </label>

                      <label className="block space-y-2">
                        <span className="text-xs font-medium pt-text-muted">Email Address</span>
                        <input
                          type="email"
                          required
                          value={formState.email}
                          onChange={(e) =>
                            setFormState((s) => ({ ...s, email: e.target.value }))
                          }
                          placeholder="you@example.com"
                          className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
                          style={{
                            borderColor: 'var(--pt-border)',
                            color: 'var(--pt-text)',
                          }}
                        />
                      </label>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-xs font-medium pt-text-muted">Subject</span>
                      <input
                        type="text"
                        value={formState.subject}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, subject: e.target.value }))
                        }
                        placeholder="Project inquiry or collaboration"
                        className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2"
                        style={{
                          borderColor: 'var(--pt-border)',
                          color: 'var(--pt-text)',
                        }}
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="text-xs font-medium pt-text-muted">Message</span>
                      <textarea
                        required
                        rows={5}
                        value={formState.message}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, message: e.target.value }))
                        }
                        placeholder="Tell me a bit about what you want to build..."
                        className="w-full px-3.5 py-2.5 text-sm border pt-btn-radius bg-transparent focus:outline-none focus:ring-2 resize-y"
                        style={{
                          borderColor: 'var(--pt-border)',
                          color: 'var(--pt-text)',
                        }}
                      />
                    </label>

                    {formNotice && (
                      <div
                        role="status"
                        className="flex items-center gap-2 text-xs font-medium px-3 py-2 border pt-btn-radius"
                        style={{
                          borderColor:
                            formNotice.kind === 'success' ? 'var(--pt-accent)' : '#ef4444',
                          color: formNotice.kind === 'success' ? 'var(--pt-text)' : '#ef4444',
                        }}
                      >
                        {formNotice.kind === 'success' && <Check className="w-4 h-4 shrink-0" />}
                        <span>{formNotice.text}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold pt-accent-btn transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>{sending ? 'Sending...' : 'Send Message'}</span>
                    </button>
                  </form>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Quiet Footer (Hidden triple-click trigger on copyright line) */}
      <footer className="border-t pt-surface-nav relative z-10 mb-16 md:mb-0">
        <div className="max-w-[1220px] mx-auto px-5 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs pt-text-muted">
          <button
            type="button"
            onClick={handleFooterTrigger}
            className="text-left select-none cursor-default hover:opacity-100 transition-opacity"
            title={config.identity.brandName}
          >
            {config.identity.footerNote}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-5">
            {pageTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigatePage(tab.id)}
                className="hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                style={{ color: activePage === tab.id ? 'var(--pt-accent)' : 'var(--pt-muted)' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Page Tab Bar (well under 15% mobile height cap) */}
      <nav
        aria-label="Mobile pages"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t pt-surface-nav px-2 flex items-center justify-around"
      >
        {pageTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigatePage(tab.id)}
              className="flex flex-col items-center justify-center gap-1 min-w-[52px] h-12 rounded-lg transition-colors cursor-pointer"
              style={{ color: active ? 'var(--pt-accent)' : 'var(--pt-muted)' }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-medium whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Project Lightbox Modal (solid surface, zero backdrop-blur over WebGL) */}
      <AnimatePresence>
        {activeProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
            style={{ backgroundColor: 'rgba(3, 6, 15, 0.88)' }}
            onClick={() => setActiveProject(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-4xl max-h-[90vh] overflow-y-auto border pt-card-radius pt-surface-solid"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden border-b pt-border bg-black">
                <ResilientImage
                  src={lightboxImages[lightboxIndex] || activeProject.imageUrl}
                  alt={activeProject.title}
                  fallbackLabel={activeProject.title}
                  className="w-full h-full object-cover"
                />

                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  aria-label="Close project view"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>

                {lightboxImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex((i) => (i - 1 + lightboxImages.length) % lightboxImages.length)
                      }
                      aria-label="Previous image"
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex((i) => (i + 1) % lightboxImages.length)}
                      aria-label="Next image"
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs pt-text-muted mb-1">
                      <span>{activeProject.category || 'Project'}</span>
                      {activeProject.year && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-data">{activeProject.year}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                      {activeProject.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3">
                    {activeProject.liveUrl.trim() && (
                      <a
                        href={safeHref(activeProject.liveUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold pt-accent-btn"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Live Site</span>
                      </a>
                    )}
                    {activeProject.repoUrl.trim() && (
                      <a
                        href={safeHref(activeProject.repoUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border pt-btn-radius pt-border hover:opacity-80"
                      >
                        <Github className="w-3.5 h-3.5" />
                        <span>Source</span>
                      </a>
                    )}
                  </div>
                </div>

                <p className="text-sm sm:text-base leading-relaxed pt-text-muted whitespace-pre-line">
                  {activeProject.description || activeProject.summary}
                </p>

                {activeProject.techStack.length > 0 && (
                  <div className="pt-4 border-t pt-border flex flex-wrap items-center gap-2 text-xs pt-text-muted">
                    <span className="font-medium" style={{ color: 'var(--pt-text)' }}>
                      Stack:
                    </span>
                    <span>{activeProject.techStack.join(' · ')}</span>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
