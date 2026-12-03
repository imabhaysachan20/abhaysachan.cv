import { useMemo, useState } from 'react';
import { Layers, ArrowRight, GitBranch, ExternalLink } from 'lucide-react';
import { PROJECTS, type PillarId, type ProjectItem } from '../data/portfolioData';
import type { LabTabId } from './EngineeringLab';

type FilterGroup = 'all' | 'backend-distributed' | 'ai' | 'systems' | 'fullstack' | 'cs';

const FILTERS: { id: FilterGroup; label: string }[] = [
  { id: 'all', label: `All (${PROJECTS.length})` },
  { id: 'backend-distributed', label: 'Backend & Distributed' },
  { id: 'ai', label: 'AI & Agents' },
  { id: 'systems', label: 'Systems & C++' },
  { id: 'fullstack', label: 'Full-Stack' },
];

const KIND_LABELS: Record<ProjectItem['kind'], string> = {
  implementation: 'Implementation',
  poc: 'Proof of concept',
  experiment: 'Experiment',
};

interface ProjectsWorkbenchProps {
  selectedId: string;
  onSelectProject: (id: string) => void;
  onOpenLab: (tab: LabTabId) => void;
}

function matchesFilter(pillars: PillarId[], filter: FilterGroup): boolean {
  if (filter === 'all') return true;
  if (filter === 'backend-distributed') {
    return pillars.includes('backend') || pillars.includes('distributed');
  }
  return pillars.includes(filter);
}

export function ProjectsWorkbench({
  selectedId,
  onSelectProject,
  onOpenLab,
}: ProjectsWorkbenchProps) {
  const [filter, setFilter] = useState<FilterGroup>('all');

  const visibleProjects = useMemo(
    () => PROJECTS.filter((p) => matchesFilter(p.pillars, filter)),
    [filter],
  );

  const activeProject = useMemo(() => {
    const found = visibleProjects.find((p) => p.id === selectedId);
    return found ?? visibleProjects[0] ?? PROJECTS[0];
  }, [visibleProjects, selectedId]);

  return (
    <section id="projects" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Layers size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
              Projects & experiments
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-medium tracking-tight">
            Things I've built, measured, and poked at
          </h2>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            Mostly built to answer a "why does this actually work like that?" question — click any
            entry to trace the architecture and observations.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
                  color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-2.5">
          {visibleProjects.map((proj) => {
            const isSelected = activeProject.id === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => onSelectProject(proj.id)}
                className="w-full text-left p-4 rounded-xl border transition-colors cursor-pointer"
                style={{
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: isSelected ? 'var(--surface)' : 'var(--bg)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-baseline gap-3">
                    <span
                      className="font-mono-tech text-xs tabular-nums"
                      style={{ color: isSelected ? 'var(--accent)' : 'var(--ink-muted)' }}
                    >
                      {proj.index}
                    </span>
                    <div>
                      <div className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                        {proj.title}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {proj.stack.map((tech) => (
                          <span
                            key={tech}
                            className="font-mono-tech text-[11px] px-2 py-0.5 rounded border"
                            style={{
                              borderColor: 'var(--border)',
                              backgroundColor: 'var(--surface)',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <span
                    className="font-mono-tech text-[11px] shrink-0"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {KIND_LABELS[proj.kind]}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="lg:col-span-6 rounded-2xl border p-6 space-y-5 lg:sticky lg:top-20"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div
            className="flex items-center justify-between gap-2 pb-4 border-b"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2">
              <GitBranch size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
              <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
                [{activeProject.index}] · {KIND_LABELS[activeProject.kind]}
              </span>
            </div>
            {activeProject.interactiveTarget?.tab && (
              <button
                type="button"
                onClick={() => onOpenLab(activeProject.interactiveTarget!.tab!)}
                className="font-mono-tech text-xs flex items-center gap-1.5 px-2.5 py-1 rounded-md cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
              >
                {activeProject.interactiveTarget.label}
                <ArrowRight size={13} strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div>
            <h3 className="text-lg font-medium">{activeProject.title}</h3>
            <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {activeProject.note}
            </p>

            {(activeProject.repoUrl || activeProject.liveUrl || activeProject.extraRepos) && (
              <div className="flex flex-wrap gap-2 mt-3">
                {activeProject.repoUrl && (
                  <a
                    href={activeProject.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-tech text-xs px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 hover:underline"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--ink)',
                    }}
                  >
                    <span>GitHub repo</span>
                    <ExternalLink size={12} strokeWidth={1.5} />
                  </a>
                )}
                {activeProject.liveUrl && (
                  <a
                    href={activeProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-tech text-xs px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 hover:underline"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--ink)',
                    }}
                  >
                    <span>Live deployment</span>
                    <ExternalLink size={12} strokeWidth={1.5} />
                  </a>
                )}
                {activeProject.extraRepos?.map((er) => (
                  <a
                    key={er.url}
                    href={er.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-tech text-xs px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 hover:underline"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <span>{er.label}</span>
                    <ExternalLink size={12} strokeWidth={1.5} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {activeProject.observations && activeProject.observations.length > 0 && (
            <div
              className="p-4 rounded-xl border space-y-2"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <div className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
                Measured observations
              </div>
              <ul className="space-y-1.5 text-xs" style={{ color: 'var(--ink)' }}>
                {activeProject.observations.map((obs) => (
                  <li key={obs} className="flex items-start gap-2">
                    <span className="font-mono-tech" style={{ color: 'var(--accent)' }}>
                      ·
                    </span>
                    <span className="tabular-nums">{obs}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
              Architecture & flow
            </div>
            <ol className="space-y-2">
              {activeProject.pipelineSteps.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-3 p-3 rounded-lg border text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span
                    className="font-mono-tech text-[11px] tabular-nums shrink-0 mt-0.5"
                    style={{ color: 'var(--accent)' }}
                  >
                    0{idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-2 pt-1">
            <div className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
              Concepts involved
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeProject.concepts.map((c) => (
                <span
                  key={c}
                  className="text-xs px-2.5 py-1 rounded-md border"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface-raised)',
                    color: 'var(--ink)',
                  }}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
