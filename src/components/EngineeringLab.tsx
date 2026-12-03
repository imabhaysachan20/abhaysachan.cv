import { Cpu, Gauge, GitFork } from 'lucide-react';
import { HashRingSandbox } from './HashRingSandbox';
import { K6LabTab } from './K6LabTab';
import { TreeLabTab } from './TreeLabTab';

export type LabTabId = 'ring' | 'k6' | 'tree';

interface EngineeringLabProps {
  activeTab: LabTabId;
  onTabChange: (tab: LabTabId) => void;
  externalRingKey: string | null;
}

const LAB_TABS: { id: LabTabId; label: string; icon: typeof Cpu }[] = [
  { id: 'ring', label: 'Consistent Hash Ring', icon: Cpu },
  { id: 'k6', label: 'URL Shortener k6 Run', icon: Gauge },
  { id: 'tree', label: 'Tree Diameter & Centroid', icon: GitFork },
];

export function EngineeringLab({
  activeTab,
  onTabChange,
  externalRingKey,
}: EngineeringLabProps) {
  return (
    <section
      id="engineering-lab"
      className="rounded-2xl border p-6 md:p-8"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div
        className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
            Interactive engineering lab
          </span>
          <h2 className="text-xl md:text-2xl font-medium tracking-tight mt-1">
            Play with the ideas I experiment on
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LAB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className="px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                }}
              >
                <Icon size={15} strokeWidth={1.5} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'ring' && <HashRingSandbox externalKey={externalRingKey} embedded />}
      {activeTab === 'k6' && <K6LabTab />}
      {activeTab === 'tree' && <TreeLabTab />}
    </section>
  );
}
