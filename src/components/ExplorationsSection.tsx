import { useState } from 'react';
import { Compass, ExternalLink, Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { EXPLORATIONS } from '../data/portfolioData';

interface ExplorationsSectionProps {
  selectedId: string;
  onSelectId: (id: string) => void;
}

export function ExplorationsSection({
  selectedId,
  onSelectId,
}: ExplorationsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const active =
    EXPLORATIONS.find((e) => e.id === selectedId) ?? EXPLORATIONS[0];

  return (
    <section id="explorations" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Compass size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
              Explorations · interactive builds
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-medium tracking-tight">
            Interactive tree & walk simulations
          </h2>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            Standalone simulations I built to visualize tree centroids, tree diameters, and
            random-walk probabilities — embedded live below as-is so anyone can play with them.
          </p>
        </div>

        <a
          href={active.path}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 self-start md:self-auto transition-colors"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink)',
          }}
        >
          <span>Open {active.title} in new tab</span>
          <ExternalLink size={14} strokeWidth={1.5} />
        </a>
      </div>

      {/* Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {EXPLORATIONS.map((item) => {
          const isSelected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectId(item.id)}
              className="text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              style={{
                borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                backgroundColor: isSelected ? 'var(--surface)' : 'var(--bg)',
              }}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{item.title}</span>
                  <span
                    className="font-mono-tech text-[11px]"
                    style={{ color: isSelected ? 'var(--accent)' : 'var(--ink-muted)' }}
                  >
                    {isSelected ? 'Active' : 'Launch'}
                  </span>
                </div>
                <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {item.subtitle}
                </div>
                <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--ink-secondary)' }}>
                  {item.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono-tech text-[11px] px-2 py-0.5 rounded border"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Embedded Frame */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--surface)',
        }}
      >
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface-raised)',
          }}
        >
          <div className="flex items-center gap-2 font-mono-tech text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span>{active.title}</span>
            <span style={{ color: 'var(--ink-muted)' }}>· {active.path}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="px-2.5 py-1 rounded border text-xs inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="Reload active exploration"
            >
              <RotateCw size={13} strokeWidth={1.5} />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="px-2.5 py-1 rounded border text-xs inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              {expanded ? (
                <>
                  <Minimize2 size={13} strokeWidth={1.5} />
                  <span>Compact</span>
                </>
              ) : (
                <>
                  <Maximize2 size={13} strokeWidth={1.5} />
                  <span>Tall view</span>
                </>
              )}
            </button>

            <a
              href={active.path}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded border text-xs inline-flex items-center gap-1.5"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              <span>Full tab</span>
              <ExternalLink size={13} strokeWidth={1.5} />
            </a>
          </div>
        </div>

        <iframe
          key={`${active.id}-${reloadNonce}`}
          src={active.path}
          title={active.title}
          className={`w-full border-0 bg-white transition-[height] duration-200 ${
            expanded ? 'h-[820px]' : 'h-[620px]'
          }`}
        />
      </div>
    </section>
  );
}
