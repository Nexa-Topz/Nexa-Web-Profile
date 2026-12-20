import { useCallback, useEffect, useState } from 'react';
import { PortfolioView } from './components/PortfolioView.tsx';
import { StudioView } from './components/StudioView.tsx';
import { DEFAULT_PORTFOLIO_CONFIG } from './data/defaults.ts';
import { checkSecretPath, fetchPortfolio, isValidPortfolioConfig } from './lib/api.ts';
import { applyPortfolioTheme } from './lib/theme.ts';
import type { PortfolioConfig, PortfolioPage } from './types/portfolio.ts';

type ActiveRoute = 'portfolio' | 'studio' | 'preview';

const VALID_PAGES: PortfolioPage[] = ['home', 'work', 'skills', 'about', 'contact'];

function getPageFromHash(): PortfolioPage {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return (VALID_PAGES.includes(hash as PortfolioPage) ? hash : 'home') as PortfolioPage;
}

export default function App() {
  const [savedConfig, setSavedConfig] = useState<PortfolioConfig>(DEFAULT_PORTFOLIO_CONFIG);
  const [draftConfig, setDraftConfig] = useState<PortfolioConfig>(DEFAULT_PORTFOLIO_CONFIG);
  const [route, setRoute] = useState<ActiveRoute>('portfolio');
  const [activePage, setActivePage] = useState<PortfolioPage>(() => getPageFromHash());
  const [studioToken, setStudioToken] = useState<string | null>(null);

  const activeConfig = route === 'studio' || route === 'preview' ? draftConfig : savedConfig;

  useEffect(() => {
    if (isValidPortfolioConfig(activeConfig)) {
      applyPortfolioTheme(activeConfig);
    }
  }, [activeConfig]);

  // Load persisted portfolio data from backend / MongoDB (falls back to bundled defaults on static hosts)
  useEffect(() => {
    let active = true;
    fetchPortfolio()
      .then((data) => {
        if (!active || !isValidPortfolioConfig(data)) return;
        setSavedConfig(data);
        setDraftConfig(data);
      })
      .catch(() => {
        // Keep initial configuration if backend API is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  // Check if current URL path or hash matches the configured secret Studio path or page tab
  useEffect(() => {
    const syncLocation = async () => {
      const pathSegment = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
      const hashSegment = window.location.hash.replace(/^#\/?/, '').split('/')[0] || '';

      if (VALID_PAGES.includes(hashSegment.toLowerCase() as PortfolioPage)) {
        setActivePage(hashSegment.toLowerCase() as PortfolioPage);
      }

      const candidate = pathSegment || hashSegment;
      if (!candidate || VALID_PAGES.includes(candidate.toLowerCase() as PortfolioPage) || candidate === 'top') {
        return;
      }
      const matched = await checkSecretPath(candidate);
      if (matched) {
        setRoute('studio');
      }
    };
    void syncLocation();

    const onHashOrPop = () => {
      void syncLocation();
    };
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('hashchange', onHashOrPop);
    return () => {
      window.removeEventListener('popstate', onHashOrPop);
      window.removeEventListener('hashchange', onHashOrPop);
    };
  }, []);

  const navigatePage = useCallback((page: PortfolioPage) => {
    setActivePage(page);
    if (window.location.hash !== `#${page}`) {
      window.history.replaceState(null, '', page === 'home' ? '/' : `/#${page}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openStudio = useCallback(() => {
    setDraftConfig(savedConfig);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [savedConfig]);

  const exitStudio = useCallback(() => {
    setRoute('portfolio');
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Discreet keyboard shortcut (Ctrl+Shift+K / Cmd+Shift+K) to access Customize Studio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setRoute((prev) => (prev === 'studio' ? 'portfolio' : 'studio'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (route === 'studio') {
    return (
      <StudioView
        draft={draftConfig}
        savedConfig={savedConfig}
        onDraftChange={setDraftConfig}
        onSaved={(next) => {
          setSavedConfig(next);
          setDraftConfig(next);
        }}
        onPreview={() => {
          setRoute('preview');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onExit={exitStudio}
        token={studioToken}
        onTokenChange={setStudioToken}
      />
    );
  }

  return (
    <PortfolioView
      config={activeConfig}
      activePage={activePage}
      onNavigatePage={navigatePage}
      onOpenSecretStudio={openStudio}
      previewBanner={
        route === 'preview'
          ? {
              onBackToStudio: () => {
                setRoute('studio');
                window.scrollTo({ top: 0, behavior: 'auto' });
              },
            }
          : undefined
      }
    />
  );
}
