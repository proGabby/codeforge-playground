import React, { useEffect, useState } from 'react';
import { BookOpen, X, Clock } from 'lucide-react';
import type { Exercise, Topic } from '../../types';

interface LessonReadmeData {
  exerciseId: string;
  languageId: string;
  title: string;
  topicTitle: string;
  content: string;
  wordCount: number;
  cached: boolean;
  source: 'turso-cache' | 'gemini' | 'fallback';
}

interface LessonReadmeModalProps {
  isOpen: boolean;
  exercise: Exercise | null;
  topic: Topic | null;
  onClose: () => void;
}

const KNOWN_HEADINGS = new Set([
  'what this is',
  'why it matters',
  'how it works',
  'watch out for',
  'behind the scenes',
  'tip for this challenge',
]);

/** Splits plain-text README blocks into clean section headings and body paragraphs. */
function parseReadmeBlocks(content: string): { heading?: string; body: string }[] {
  const rawBlocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const blocks: { heading?: string; body: string }[] = [];

  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);

    if (lines.length >= 2 && lines[0].length <= 48 && !lines[0].endsWith('.')) {
      blocks.push({ heading: lines[0], body: lines.slice(1).join(' ') });
      continue;
    }

    if (
      lines.length === 1 &&
      (KNOWN_HEADINGS.has(lines[0].toLowerCase()) ||
        (lines[0].length <= 40 && !lines[0].endsWith('.') && i + 1 < rawBlocks.length))
    ) {
      const nextBlock = rawBlocks[i + 1];
      if (nextBlock) {
        blocks.push({ heading: lines[0], body: nextBlock.replace(/\n+/g, ' ') });
        i++;
        continue;
      }
    }

    blocks.push({ body: lines.join(' ') });
  }

  return blocks;
}

export const LessonReadmeModal: React.FC<LessonReadmeModalProps> = ({
  isOpen,
  exercise,
  topic,
  onClose,
}) => {
  const [data, setData] = useState<LessonReadmeData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !exercise) return;

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const params = new URLSearchParams({
      exerciseId: exercise.id,
      languageId: exercise.languageId || 'go',
    });

    fetch(`/api/curriculum/readme?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || 'Failed to load lesson guide');
        }
        return res.json();
      })
      .then((json: LessonReadmeData) => {
        if (!cancelled) {
          setData(json);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err.message || 'Could not load lesson guide.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, exercise?.id, exercise?.languageId]);

  if (!isOpen || !exercise) return null;

  const topicTitle = (topic?.title || data?.topicTitle || 'Lesson Guide').replace(/^\d+\.\s*/, '');
  const blocks = data?.content ? parseReadmeBlocks(data.content) : [];
  const readMinutes = Math.max(1, Math.ceil((data?.wordCount || 180) / 180));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Read Me: ${exercise.title}`}
    >
      <div
        className="w-full max-w-xl max-h-[85vh] bg-[#0E131F] border border-[#1E273B] rounded-[14px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#182133] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#3B82F6]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{topicTitle} · Lesson Guide</span>
            </div>
            <h2 className="text-base font-bold text-[#F2F4F8] leading-snug">
              {exercise.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[8px] text-[#737F94] hover:text-[#F2F4F8] hover:bg-[#182133] transition-colors cursor-pointer"
            title="Close Read Me (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 custom-scrollbar">
          {isLoading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3.5 bg-[#182133] rounded w-1/3" />
              <div className="h-3 bg-[#121620] rounded w-full" />
              <div className="h-3 bg-[#121620] rounded w-11/12" />
              <div className="h-3 bg-[#121620] rounded w-4/5" />
              <div className="h-3.5 bg-[#182133] rounded w-1/4 mt-4" />
              <div className="h-3 bg-[#121620] rounded w-full" />
              <div className="h-3 bg-[#121620] rounded w-5/6" />
            </div>
          ) : error ? (
            <div className="bg-red-950/30 border border-red-500/30 rounded-[10px] p-4 text-xs text-red-300">
              {error}
            </div>
          ) : (
            <div className="space-y-5">
              {blocks.map((block, idx) => (
                <section key={idx} className="space-y-1.5">
                  {block.heading && (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                      {block.heading}
                    </h3>
                  )}
                  <p className="text-[13.5px] text-[#CBD5E1] leading-relaxed">
                    {block.body}
                  </p>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#182133] bg-[#0B101B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#737F94]">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {data ? `${data.wordCount} words · ~${readMinutes} min read` : 'Plain-English guide'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-[8px] bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Back to exercise
          </button>
        </div>
      </div>
    </div>
  );
};
