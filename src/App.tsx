import { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Sun, Moon, Command, ArrowDown, ArrowUpRight, Activity } from 'lucide-react';
import { PROFILE } from './data/portfolioData';
import { InteractiveConsole } from './components/InteractiveConsole';
import { EngineeringLab, type LabTabId } from './components/EngineeringLab';
import { ExplorationsSection } from './components/ExplorationsSection';
import { ProjectsWorkbench } from './components/ProjectsWorkbench';
import { StackMatrix } from './components/StackMatrix';
import { CuriosityExplorer } from './components/CuriosityExplorer';
import { CommandPalette } from './components/CommandPalette';

type ThemeMode = 'paper' | 'graphite';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>('paper');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState('url-shortener');
  const [selectedExplorationId, setSelectedExplorationId] = useState('centeroid');
  const [activeLabTab, setActiveLabTab] = useState<LabTabId>('ring');
  const [externalRingKey, setExternalRingKey] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'paper' ? 'graphite' : 'paper'));
  }, []);

  const jumpTo = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const openLabTab = useCallback(
    (tab: LabTabId) => {
      setActiveLabTab(tab);
      jumpTo('engineering-lab');
    },
    [jumpTo],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen drafting-grid">
      {/* Quiet Top Navigation */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-sm"
        style={{
          borderColor: 'var(--border)',
          backgroundColor:
            theme === 'paper' ? 'rgba(246, 244, 239, 0.88)' : 'rgba(18, 19, 21, 0.88)',
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="font-mono-tech text-sm font-medium tracking-tight flex items-center gap-2"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span>{PROFILE.domain}</span>
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-xs"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <a href="#engineering-lab" className="hover:text-[var(--ink)] transition-colors">
              Interactive Lab
            </a>
            <a href="#explorations" className="hover:text-[var(--ink)] transition-colors">
              Explorations
            </a>
            <a href="#projects" className="hover:text-[var(--ink)] transition-colors">
              Projects
            </a>
            <a href="#stack" className="hover:text-[var(--ink)] transition-colors">
              Pillars & Stack
            </a>
            <a href="#curiosity" className="hover:text-[var(--ink)] transition-colors">
              Curiosity Index
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Command size={13} strokeWidth={1.5} />
              <span>Menu</span>
              <span className="keycap">Ctrl K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              {theme === 'paper' ? (
                <Moon size={16} strokeWidth={1.5} />
              ) : (
                <Sun size={16} strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="max-w-6xl mx-auto px-6 py-12 md:py-16 space-y-20">
        {/* Hero Split */}
        <section className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border font-mono-tech text-xs"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span>{PROFILE.name}</span>
                <span style={{ color: 'var(--ink-muted)' }}>·</span>
                <span>{PROFILE.education}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-[40px] font-medium tracking-tight leading-[1.15]">
                {PROFILE.tagline}
              </h1>

              <p
                className="text-base leading-relaxed max-w-xl"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {PROFILE.bio}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openLabTab('ring')}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  Open Engineering Lab
                  <ArrowDown size={15} strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={() => jumpTo('curiosity')}
                  className="px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                  }}
                >
                  Browse rabbit holes
                </button>
              </div>

              {/* Real Social Links */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                {PROFILE.links.map((link) => (
                  <a
                    key={link.id}
                    href={link.href}
                    target={link.id === 'email' ? undefined : '_blank'}
                    rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                    className="inline-flex items-center gap-1 font-mono-tech text-xs underline-offset-4 hover:underline"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <span>{link.label}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>({link.handle})</span>
                    <ArrowUpRight size={13} strokeWidth={1.5} />
                  </a>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <InteractiveConsole
                onToggleTheme={toggleTheme}
                onJumpTo={jumpTo}
                onOpenLab={openLabTab}
                onTestRingKey={(key) => {
                  setExternalRingKey(key);
                  openLabTab('ring');
                }}
              />
            </div>
          </div>

          {/* Currently Obsessed With Strip */}
          <div
            className="rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <Activity size={15} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
              <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
                Current intellectual obsessions
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PROFILE.obsessions.map((item, idx) => (
                <div
                  key={item}
                  className="flex items-baseline gap-2.5 text-xs leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <span
                    className="font-mono-tech text-[11px] tabular-nums shrink-0"
                    style={{ color: 'var(--accent)' }}
                  >
                    0{idx + 1}
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Engineering Lab (Hash Ring + k6 Run + Tree Lab) */}
        <EngineeringLab
          activeTab={activeLabTab}
          onTabChange={setActiveLabTab}
          externalRingKey={externalRingKey}
        />

        {/* Standalone Random Walk & Tree Explorations */}
        <ExplorationsSection
          selectedId={selectedExplorationId}
          onSelectId={setSelectedExplorationId}
        />

        {/* Projects & Architecture */}
        <ProjectsWorkbench
          selectedId={selectedProjectId}
          onSelectProject={setSelectedProjectId}
          onOpenLab={openLabTab}
        />

        {/* Six Pillars & Honest Stack */}
        <StackMatrix />

        {/* Curiosity Index & Rabbit Holes */}
        <CuriosityExplorer />
      </main>

      {/* Footer */}
      <footer
        className="border-t mt-20"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div
          className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
          style={{ color: 'var(--ink-muted)' }}
        >
          <div className="space-y-1">
            <div className="font-mono-tech" style={{ color: 'var(--ink)' }}>
              {PROFILE.name} · {PROFILE.domain}
            </div>
            <div>
              A live notebook of what I build, measure, and think about — not a corporate resume.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono-tech">
            {PROFILE.links.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="hover:underline underline-offset-4"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {link.label}
              </a>
            ))}
            <span>·</span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Ctrl K
            </button>
          </div>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onJumpTo={jumpTo}
        onOpenLab={openLabTab}
        onSelectExploration={(id) => {
          setSelectedExplorationId(id);
          jumpTo('explorations');
        }}
        onSelectProject={setSelectedProjectId}
        onToggleTheme={toggleTheme}
        onTestRingKey={(k) => setExternalRingKey(k)}
      />
      <Analytics />
    </div>
  );
}

export default App;
