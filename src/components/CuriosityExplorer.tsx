import { useMemo, useState } from 'react';
import {
  Compass,
  Shuffle,
  Landmark,
  TrendingUp,
  Sigma,
  Orbit,
  Brain,
  BookOpen,
  Globe,
  Lightbulb,
  ScrollText,
  Film,
  Atom,
  Crown,
} from 'lucide-react';
import {
  BOOKSHELF,
  CURIOSITY_LENSES,
  CURIOSITY_SUBJECTS,
  RABBIT_HOLES,
  type CuriosityLens,
  type CuriositySubject,
} from '../data/portfolioData';

function SubjectIcon({ icon }: { icon: CuriositySubject['icon'] }) {
  const props = { size: 16, strokeWidth: 1.5 };
  switch (icon) {
    case 'landmark':
      return <Landmark {...props} />;
    case 'trending-up':
      return <TrendingUp {...props} />;
    case 'sigma':
      return <Sigma {...props} />;
    case 'orbit':
      return <Orbit {...props} />;
    case 'brain':
      return <Brain {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'globe':
      return <Globe {...props} />;
    case 'lightbulb':
      return <Lightbulb {...props} />;
    case 'scroll-text':
      return <ScrollText {...props} />;
    case 'film':
      return <Film {...props} />;
    case 'atom':
      return <Atom {...props} />;
    case 'crown':
      return <Crown {...props} />;
  }
}

export function CuriosityExplorer() {
  const [activeLens, setActiveLens] = useState<CuriosityLens | 'all'>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('history');
  const [rabbitIndex, setRabbitIndex] = useState<number>(0);

  const currentRabbit = RABBIT_HOLES[rabbitIndex];

  const visibleSubjects = useMemo(() => {
    if (activeLens === 'all') return CURIOSITY_SUBJECTS;
    return CURIOSITY_SUBJECTS.filter((s) => s.lens === activeLens);
  }, [activeLens]);

  const activeSubject = useMemo(() => {
    return (
      visibleSubjects.find((s) => s.id === selectedSubjectId) ??
      visibleSubjects[0] ??
      CURIOSITY_SUBJECTS[0]
    );
  }, [visibleSubjects, selectedSubjectId]);

  const pullNextRabbitHole = () => {
    const nextIdx = (rabbitIndex + 1) % RABBIT_HOLES.length;
    setRabbitIndex(nextIdx);
  };

  return (
    <section id="curiosity" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Compass size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
              Curiosity index & rabbit holes
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-medium tracking-tight">
            Things I think about outside code
          </h2>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            A collection of interests, not qualifications — spanning the past, the present, and
            questions about how the universe works.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveLens('all')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
            style={{
              borderColor: activeLens === 'all' ? 'var(--accent)' : 'var(--border)',
              backgroundColor: activeLens === 'all' ? 'var(--accent-soft)' : 'var(--surface)',
            }}
          >
            All lenses (12)
          </button>
          {CURIOSITY_LENSES.map((lens) => {
            const active = activeLens === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                onClick={() => setActiveLens(lens.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
                  color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                }}
              >
                {lens.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Rabbit Hole Card */}
      <div
        className="rounded-2xl border p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
              Rabbit hole #{rabbitIndex + 1}/{RABBIT_HOLES.length}
            </span>
            <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
              · {CURIOSITY_LENSES.find((l) => l.id === currentRabbit.lens)?.label}
            </span>
          </div>
          <p className="text-base md:text-lg font-medium">{currentRabbit.question}</p>
          <div className="flex flex-wrap gap-1.5">
            {currentRabbit.relatedSubjects.map((subj) => (
              <span
                key={subj}
                className="font-mono-tech text-[11px] px-2 py-0.5 rounded border"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {subj}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={pullNextRabbitHole}
          className="px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 shrink-0 transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg)',
            color: 'var(--ink)',
          }}
        >
          <Shuffle size={14} strokeWidth={1.5} />
          Pull another thread
        </button>
      </div>

      {/* Subjects Grid + Active Subject Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleSubjects.map((subject) => {
            const selected = activeSubject.id === subject.id;
            const highlightedByRabbit = currentRabbit.relatedSubjects.includes(subject.title);
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => setSelectedSubjectId(subject.id)}
                className="text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3"
                style={{
                  borderColor: selected
                    ? 'var(--accent)'
                    : highlightedByRabbit
                      ? 'var(--border-strong)'
                      : 'var(--border)',
                  backgroundColor: selected ? 'var(--surface)' : 'var(--bg)',
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: selected ? 'var(--accent)' : 'var(--ink-secondary)',
                    }}
                  >
                    <SubjectIcon icon={subject.icon} />
                  </span>
                  <div>
                    <div className="text-sm font-medium">{subject.title}</div>
                    <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {subject.topics.length} threads
                    </div>
                  </div>
                </div>
                {highlightedByRabbit && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    title="Connected to current rabbit hole"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center gap-2.5 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <span style={{ color: 'var(--accent)' }}>
              <SubjectIcon icon={activeSubject.icon} />
            </span>
            <div>
              <h3 className="text-base font-medium">{activeSubject.title}</h3>
              <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {CURIOSITY_LENSES.find((l) => l.id === activeSubject.lens)?.label}
              </div>
            </div>
          </div>

          <ul className="space-y-2.5">
            {activeSubject.topics.map((topic) => (
              <li
                key={topic}
                className="p-3 rounded-lg border text-xs leading-relaxed"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {topic}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bookshelf */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-medium">Books on the desk</h3>
          </div>
          <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
            History, philosophy, behaviour & systems
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {BOOKSHELF.map((book) => (
            <div
              key={book.id}
              className="p-4 rounded-xl border flex flex-col justify-between gap-3"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
              }}
            >
              <div>
                <div className="text-sm font-medium leading-snug">{book.title}</div>
                <div className="text-xs mt-1" style={{ color: 'var(--ink-secondary)' }}>
                  {book.author}
                </div>
              </div>
              <div
                className="font-mono-tech text-[11px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                {book.subject}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
