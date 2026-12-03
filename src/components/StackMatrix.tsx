import { useMemo, useState } from 'react';
import { Blocks, Search } from 'lucide-react';
import { PILLARS, TECH_TIERS, type PillarId, type TechTier } from '../data/portfolioData';

const TIER_DOT: Record<TechTier, string> = {
  built: 'var(--node-b)',
  worked: 'var(--accent)',
  exploring: 'var(--node-c)',
};

export function StackMatrix() {
  const [selectedPillar, setSelectedPillar] = useState<PillarId | 'all'>('all');
  const [selectedTier, setSelectedTier] = useState<TechTier | 'all'>('all');
  const [query, setQuery] = useState('');

  const visibleTiers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TECH_TIERS.filter((g) => selectedTier === 'all' || g.tier === selectedTier)
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => !q || item.toLowerCase().includes(q)),
      }))
      .filter((g) => g.items.length > 0);
  }, [selectedTier, query]);

  return (
    <section id="stack" className="space-y-8">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Blocks size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
          <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
            Technical identity & honest depth
          </span>
        </div>
        <h2 className="text-2xl md:text-3xl font-medium tracking-tight">
          Six pillars — without flattening everything into one skill bar
        </h2>
        <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
          Backend Engineering, Distributed Systems, and AI Engineering are the main thread, backed
          by Systems Programming and CS fundamentals. Tools are split into what I've built with,
          worked with, and am actively exploring.
        </p>
      </div>

      {/* Six Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PILLARS.map((pillar) => {
          const isCentral = pillar.role === 'central';
          const active = selectedPillar === pillar.id;
          return (
            <button
              key={pillar.id}
              type="button"
              onClick={() =>
                setSelectedPillar((prev) => (prev === pillar.id ? 'all' : pillar.id))
              }
              className="text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              style={{
                borderColor: active
                  ? 'var(--accent)'
                  : isCentral
                    ? 'var(--border-strong)'
                    : 'var(--border)',
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-tech text-xs tabular-nums"
                    style={{ color: isCentral ? 'var(--accent)' : 'var(--ink-muted)' }}
                  >
                    [{pillar.code}]
                  </span>
                  <span className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {isCentral ? 'Core focus' : 'Foundation'}
                  </span>
                </div>
                <h3 className="text-base font-medium">{pillar.title}</h3>
                <p className="font-mono-tech text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {pillar.headline}
                </p>
              </div>

              <ul className="space-y-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {pillar.topics.map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="font-mono-tech text-[10px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      —
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      {/* Built with / Worked with / Exploring */}
      <div
        className="rounded-2xl border p-6 space-y-5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTier('all')}
              className="px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer"
              style={{
                borderColor: selectedTier === 'all' ? 'var(--accent)' : 'var(--border)',
                backgroundColor: selectedTier === 'all' ? 'var(--accent-soft)' : 'var(--bg)',
              }}
            >
              All tiers
            </button>
            {TECH_TIERS.map((g) => {
              const active = selectedTier === g.tier;
              return (
                <button
                  key={g.tier}
                  type="button"
                  onClick={() =>
                    setSelectedTier((prev) => (prev === g.tier ? 'all' : g.tier))
                  }
                  className="px-2.5 py-1 rounded-md text-xs border flex items-center gap-2 transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: TIER_DOT[g.tier] }}
                  />
                  <span>{g.label}</span>
                </button>
              );
            })}
            <span className="font-mono-tech text-[11px] ml-1" style={{ color: 'var(--ink-muted)' }}>
              (provisional)
            </span>
          </div>

          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border min-w-[220px]"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <Search size={14} strokeWidth={1.5} style={{ color: 'var(--ink-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter (e.g. Redis, MCP, k6)"
              aria-label="Filter technologies"
              className="flex-1 bg-transparent text-xs focus:outline-none"
              style={{ color: 'var(--ink)' }}
            />
          </div>
        </div>

        {visibleTiers.length === 0 ? (
          <div className="py-6 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            No matching items.
          </div>
        ) : (
          <div className="space-y-6">
            {visibleTiers.map((group) => (
              <div key={group.tier} className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: TIER_DOT[group.tier] }}
                    />
                    <span className="text-sm font-medium">{group.label}</span>
                  </div>
                  <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {group.description}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1 rounded-md border text-xs"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--bg)',
                        color: 'var(--ink)',
                      }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
