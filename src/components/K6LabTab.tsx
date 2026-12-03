import { useState } from 'react';
import { Gauge, Server, Database, ArrowRight } from 'lucide-react';

type VuPoint = 10 | 25 | 50 | 100;
type PoolMode = 'default-pool' | 'one-per-worker';

const VU_POINTS: VuPoint[] = [10, 25, 50, 100];

export function K6LabTab() {
  const [selectedVu, setSelectedVu] = useState<VuPoint>(100);
  const [poolMode, setPoolMode] = useState<PoolMode>('one-per-worker');

  const is100 = selectedVu === 100;

  return (
    <div className="space-y-6 pt-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-medium">
            URL Shortener — EC2 (t3.micro) k6 load experiment
          </h3>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            Real load-testing notes from running Node.js + PostgreSQL behind Nginx on a single AWS
            EC2 t3.micro instance.
          </p>
        </div>

        {/* VU Selector */}
        <div className="flex items-center gap-1.5">
          <span className="font-mono-tech text-xs mr-1" style={{ color: 'var(--ink-muted)' }}>
            VUs tested:
          </span>
          {VU_POINTS.map((vu) => {
            const active = selectedVu === vu;
            return (
              <button
                key={vu}
                type="button"
                onClick={() => setSelectedVu(vu)}
                className="font-mono-tech text-xs px-3 py-1.5 rounded-lg border tabular-nums transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                }}
              >
                {vu}
              </button>
            );
          })}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="p-4 rounded-xl border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Throughput ({selectedVu} VUs)
          </div>
          <div className="font-mono-tech text-xl font-medium tabular-nums mt-1">
            {is100 ? '~6,496 req/s' : 'Tested'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {is100 ? '30s sustained run' : 'Baseline sweep step'}
          </div>
        </div>

        <div
          className="p-4 rounded-xl border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Average latency
          </div>
          <div className="font-mono-tech text-xl font-medium tabular-nums mt-1">
            {is100 ? '14.13 ms' : '—'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {is100 ? 'Across 30s at 100 VUs' : 'Select 100 VUs for recorded run'}
          </div>
        </div>

        <div
          className="p-4 rounded-xl border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Median latency
          </div>
          <div className="font-mono-tech text-xl font-medium tabular-nums mt-1">
            {is100 ? '10.88 ms' : '—'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {is100 ? '50th percentile' : 'Select 100 VUs for recorded run'}
          </div>
        </div>

        <div
          className="p-4 rounded-xl border"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Max tail latency
          </div>
          <div
            className="font-mono-tech text-xl font-medium tabular-nums mt-1"
            style={{ color: is100 ? 'var(--accent)' : 'var(--ink)' }}
          >
            {is100 ? '740.3 ms' : '—'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {is100 ? 'Tail spike under contention' : 'Select 100 VUs for recorded run'}
          </div>
        </div>
      </div>

      {/* Bottleneck Investigation */}
      <div
        className="rounded-xl border p-5 space-y-4"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gauge size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="text-sm font-medium">
              Bottleneck investigation: PM2 clustering & DB connections
            </span>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPoolMode('default-pool')}
              className="px-3 py-1 rounded-md text-xs border transition-colors cursor-pointer"
              style={{
                borderColor: poolMode === 'default-pool' ? 'var(--accent)' : 'var(--border)',
                backgroundColor:
                  poolMode === 'default-pool' ? 'var(--accent-soft)' : 'var(--surface)',
              }}
            >
              Default idle pool
            </button>
            <button
              type="button"
              onClick={() => setPoolMode('one-per-worker')}
              className="px-3 py-1 rounded-md text-xs border transition-colors cursor-pointer"
              style={{
                borderColor: poolMode === 'one-per-worker' ? 'var(--accent)' : 'var(--border)',
                backgroundColor:
                  poolMode === 'one-per-worker' ? 'var(--accent-soft)' : 'var(--surface)',
              }}
            >
              1 conn / worker test
            </button>
          </div>
        </div>

        {/* Visual Pipeline */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div
            className="p-3.5 rounded-lg border space-y-1"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-center gap-2 font-mono-tech text-xs">
              <Server size={14} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
              <span>Nginx + k6 ({selectedVu} VUs)</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Reverse proxy forwarding concurrent requests on AWS EC2 t3.micro.
            </p>
          </div>

          <div
            className="p-3.5 rounded-lg border space-y-1"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-center gap-2 font-mono-tech text-xs">
              <ArrowRight size={14} strokeWidth={1.5} style={{ color: 'var(--node-b)' }} />
              <span>PM2 + systemd (Node.js)</span>
            </div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Observed that adding PM2 cluster workers did not scale throughput linearly.
            </p>
          </div>

          <div
            className="p-3.5 rounded-lg border space-y-1"
            style={{
              borderColor: poolMode === 'default-pool' ? 'var(--accent)' : 'var(--node-b)',
              backgroundColor: 'var(--surface)',
            }}
          >
            <div className="flex items-center gap-2 font-mono-tech text-xs">
              <Database size={14} strokeWidth={1.5} style={{ color: 'var(--node-c)' }} />
              <span>
                PostgreSQL ({poolMode === 'default-pool' ? 'excessive idle conns' : '1 conn / worker'})
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {poolMode === 'default-pool'
                ? 'Clustered workers accumulated excessive idle PostgreSQL connections under load.'
                : 'Experimented with capping DB connections per Node worker down to 1 to reduce contention.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
