import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { EXPLORATIONS, PROFILE, PROJECTS } from '../data/portfolioData';
import type { LabTabId } from './EngineeringLab';

interface CommandAction {
  id: string;
  label: string;
  meta: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onJumpTo: (sectionId: string) => void;
  onOpenLab: (tab: LabTabId) => void;
  onSelectExploration: (id: string) => void;
  onSelectProject: (projectId: string) => void;
  onToggleTheme: () => void;
  onTestRingKey: (key: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  onJumpTo,
  onOpenLab,
  onSelectExploration,
  onSelectProject,
  onToggleTheme,
  onTestRingKey,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const nav: CommandAction[] = [
      {
        id: 'lab-ring',
        label: 'Lab: Consistent Hash Ring Simulator',
        meta: 'Interactive',
        run: () => onOpenLab('ring'),
      },
      {
        id: 'lab-k6',
        label: 'Lab: URL Shortener k6 Load Experiment',
        meta: 'Interactive',
        run: () => onOpenLab('k6'),
      },
      {
        id: 'lab-tree',
        label: 'Lab: Tree Diameter, Centroid, BFS & DFS',
        meta: 'Interactive',
        run: () => onOpenLab('tree'),
      },
      {
        id: 'nav-projects',
        label: 'Jump to Projects & Experiments',
        meta: 'Section',
        run: () => onJumpTo('projects'),
      },
      {
        id: 'nav-stack',
        label: 'Jump to Pillars & Stack Tiers',
        meta: 'Section',
        run: () => onJumpTo('stack'),
      },
      {
        id: 'nav-curiosity',
        label: 'Jump to Curiosity Index & Rabbit Holes',
        meta: 'Section',
        run: () => onJumpTo('curiosity'),
      },
      {
        id: 'act-theme',
        label: 'Toggle Paper / Graphite Theme',
        meta: 'Theme',
        run: onToggleTheme,
      },
      {
        id: 'act-ring-test',
        label: 'Hash test key "abhay:1024" on ring',
        meta: 'Hash Ring',
        run: () => {
          onTestRingKey('abhay:1024');
          onOpenLab('ring');
        },
      },
    ];

    const projectActions: CommandAction[] = PROJECTS.map((p) => ({
      id: `proj-${p.id}`,
      label: p.title,
      meta: `Project ${p.index}`,
      run: () => {
        onSelectProject(p.id);
        onJumpTo('projects');
      },
    }));

    const explorationActions: CommandAction[] = EXPLORATIONS.map((exp) => ({
      id: `exp-${exp.id}`,
      label: `Exploration: ${exp.title}`,
      meta: 'Interactive sim',
      run: () => onSelectExploration(exp.id),
    }));

    const linkActions: CommandAction[] = PROFILE.links.map((l) => ({
      id: `link-${l.id}`,
      label: `Open ${l.label} (${l.handle})`,
      meta: 'External',
      run: () => window.open(l.href, '_blank', 'noopener,noreferrer'),
    }));

    return [...nav, ...explorationActions, ...projectActions, ...linkActions];
  }, [onJumpTo, onOpenLab, onSelectExploration, onSelectProject, onToggleTheme, onTestRingKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.meta.toLowerCase().includes(q),
    );
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border overflow-hidden shadow-lg"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div
          className="px-4 py-3 border-b flex items-center gap-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search size={16} strokeWidth={1.5} style={{ color: 'var(--ink-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a lab, project, section, or link"
            className="flex-1 bg-transparent text-sm focus:outline-none"
            style={{ color: 'var(--ink)' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              No matching commands
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between gap-3 transition-colors hover:bg-[var(--surface-raised)] cursor-pointer"
              >
                <span className="text-sm">{item.label}</span>
                <span className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {item.meta}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
