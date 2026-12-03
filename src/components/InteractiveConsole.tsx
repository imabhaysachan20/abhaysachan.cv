import { useState, useRef } from 'react';
import { Terminal, CornerDownLeft } from 'lucide-react';
import { BOOKSHELF, PILLARS, PROFILE, PROJECTS, RABBIT_HOLES } from '../data/portfolioData';
import { fnv1a32, hashToAngle } from '../utils/consistentHash';
import type { LabTabId } from './EngineeringLab';

interface ConsoleLine {
  id: number;
  kind: 'cmd' | 'out';
  text: string;
}

interface InteractiveConsoleProps {
  onToggleTheme: () => void;
  onJumpTo: (sectionId: string) => void;
  onTestRingKey: (key: string) => void;
  onOpenLab: (tab: LabTabId) => void;
}

const INITIAL_LINES: ConsoleLine[] = [
  { id: 1, kind: 'cmd', text: 'whoami' },
  {
    id: 2,
    kind: 'out',
    text: 'Abhay Sachan · CSE (IET Lucknow) · backend, distributed systems, AI agents, C/C++ internals & random rabbit holes.',
  },
  { id: 3, kind: 'cmd', text: 'help' },
  {
    id: 4,
    kind: 'out',
    text: 'Try: now | books | k6 | tree | ring <key> | rabbit | links | pillars | theme | clear',
  },
];

export function InteractiveConsole({
  onToggleTheme,
  onJumpTo,
  onTestRingKey,
  onOpenLab,
}: InteractiveConsoleProps) {
  const [lines, setLines] = useState<ConsoleLine[]>(INITIAL_LINES);
  const [input, setInput] = useState('');
  const nextId = useRef(5);
  const bodyRef = useRef<HTMLDivElement>(null);

  const appendLines = (newEntries: Omit<ConsoleLine, 'id'>[]) => {
    setLines((prev) => {
      const appended = newEntries.map((entry) => ({
        ...entry,
        id: nextId.current++,
      }));
      return [...prev, ...appended].slice(-16);
    });
    requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
      }
    });
  };

  const execute = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const [cmd, ...rest] = trimmed.split(/\s+/);
    const arg = rest.join(' ');
    const lower = cmd.toLowerCase();

    if (lower === 'clear') {
      setLines([]);
      return;
    }

    let output = '';

    switch (lower) {
      case 'help':
        output =
          'Commands: whoami, now, books, links, pillars, projects, k6, tree, ring <key>, rabbit, theme, goto <lab|projects|stack|curiosity>, clear';
        break;
      case 'books':
        output = BOOKSHELF.map((b) => `· ${b.title} — ${b.author}`).join('\n');
        break;
      case 'whoami':
        output =
          'Abhay Sachan (abhaysachan.cv) — CSE from IET Lucknow. Asks "why?" from first principles; splits time between distributed/AI systems and finance/math rabbit holes.';
        break;
      case 'now':
        output = PROFILE.obsessions.map((o, i) => `${i + 1}. ${o}`).join('\n');
        break;
      case 'links':
        output = PROFILE.links.map((l) => `${l.label}: ${l.handle} (${l.href})`).join('\n');
        break;
      case 'pillars':
        output = PILLARS.map((p) => `[${p.code}] ${p.title}`).join(' · ');
        break;
      case 'projects':
        output = PROJECTS.map((p) => `${p.index}. ${p.title}`).join('\n');
        break;
      case 'k6':
        onOpenLab('k6');
        output = 'EC2 t3.micro @ 100 VUs (30s): ~6,496 req/s, 14.13ms avg, 10.88ms median, 740.3ms max. Opened k6 tab.';
        break;
      case 'tree':
        onOpenLab('tree');
        output = 'Opened Tree Diameter & Centroid lab.';
        break;
      case 'rabbit': {
        const pick = RABBIT_HOLES[Math.floor(Math.random() * RABBIT_HOLES.length)];
        output = `[${pick.lens}] ${pick.question}`;
        break;
      }
      case 'ring': {
        const targetKey = arg || 'user:42';
        const hash = fnv1a32(targetKey);
        const angle = hashToAngle(hash).toFixed(1);
        onTestRingKey(targetKey);
        output = `FNV1a("${targetKey}") = 0x${hash.toString(16).padStart(8, '0')} (${angle}°) — routed in Hash Ring tab.`;
        break;
      }
      case 'theme':
        onToggleTheme();
        output = 'Switched theme.';
        break;
      case 'goto': {
        const targetMap: Record<string, string> = {
          lab: 'engineering-lab',
          sandbox: 'engineering-lab',
          ring: 'engineering-lab',
          explore: 'explorations',
          explorations: 'explorations',
          work: 'projects',
          projects: 'projects',
          stack: 'stack',
          curiosity: 'curiosity',
        };
        const dest = targetMap[arg.toLowerCase()];
        if (dest) {
          onJumpTo(dest);
          output = `Scrolled to #${dest}.`;
        } else {
          output = 'Targets: lab, explorations, projects, stack, curiosity';
        }
        break;
      }
      default:
        output = `Unknown command "${cmd}". Type "help" to see what runs here.`;
    }

    appendLines([
      { kind: 'cmd', text: trimmed },
      { kind: 'out', text: output },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    execute(input);
    setInput('');
  };

  const quickCommands = ['now', 'k6', 'tree', 'rabbit'];

  return (
    <div
      className="rounded-xl border overflow-hidden flex flex-col"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div
        className="px-4 py-2.5 border-b flex items-center justify-between gap-2"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface-raised)',
        }}
      >
        <div className="flex items-center gap-2">
          <Terminal size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
          <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-secondary)' }}>
            abhaysachan.cv — shell
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {quickCommands.map((qc) => (
            <button
              key={qc}
              type="button"
              onClick={() => execute(qc)}
              className="font-mono-tech text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--ink-secondary)',
                backgroundColor: 'var(--surface)',
              }}
            >
              {qc}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={bodyRef}
        className="p-4 font-mono-tech text-xs leading-relaxed space-y-2 h-56 overflow-y-auto"
      >
        {lines.map((line) => (
          <div key={line.id} className="whitespace-pre-wrap">
            {line.kind === 'cmd' ? (
              <div className="flex items-baseline gap-2">
                <span style={{ color: 'var(--accent)' }}>$</span>
                <span style={{ color: 'var(--ink)' }}>{line.text}</span>
              </div>
            ) : (
              <div className="pl-4" style={{ color: 'var(--ink-secondary)' }}>
                {line.text}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="px-4 py-2.5 border-t flex items-center gap-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
          $
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a command (now, k6, tree, rabbit, ring key-1)..."
          aria-label="Interactive portfolio terminal input"
          className="flex-1 bg-transparent font-mono-tech text-xs focus:outline-none"
          style={{ color: 'var(--ink)' }}
        />
        <button
          type="submit"
          aria-label="Run command"
          className="p-1 rounded transition-colors cursor-pointer"
          style={{ color: 'var(--ink-muted)' }}
        >
          <CornerDownLeft size={14} strokeWidth={1.5} />
        </button>
      </form>
    </div>
  );
}
