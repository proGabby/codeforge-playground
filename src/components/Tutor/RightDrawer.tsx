import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, BookOpen, Lightbulb, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { splitMentorParagraphs, parseMentorParagraph } from '../../utils/mentorFormatting';
import { LessonReadmeModal } from './LessonReadmeModal';
import { DiscussionPanel } from './DiscussionPanel';

/** Renders plain text with inline `backtick` spans styled as code pills. */
function renderInlineCode(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-[4px] bg-[#182133] text-[#93C5FD] font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const RightDrawer: React.FC = () => {
  const {
    activeExercise,
    activeTopic,
    chatMessages,
    isAskingAi,
    askAiMentor,
    executionResult,
    submissionResult,
    activeHintLevel,
    setActiveHintLevel,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'concept' | 'discussion'>('concept');
  const [questionInput, setQuestionInput] = useState('');
  const [isReadmeOpen, setIsReadmeOpen] = useState(false);
  const [discussionCount, setDiscussionCount] = useState<number>(0);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Check if we are currently in failure or compiler error state
  const isCompilerError = executionResult && !executionResult.compiledSuccessfully;
  const isTestFailure =
    Boolean(submissionResult && !submissionResult.success) ||
    Boolean(submissionResult?.testDetails?.some((t) => !t.passed));
  const hasFailed = isCompilerError || isTestFailure;

  useEffect(() => {
    setDiscussionCount(0);
  }, [activeExercise?.id]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isAskingAi]);

  const handleSendQuestion = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!questionInput.trim() || isAskingAi) return;
    askAiMentor(questionInput.trim());
    setQuestionInput('');
  };

  const topicOrder = activeTopic?.order ? String(activeTopic.order).padStart(2, '0') : '01';
  const topicExercises = (activeTopic as any)?.exercises || [];
  const exPosition = activeExercise
    ? topicExercises.findIndex((e: any) => e.id === activeExercise.id)
    : -1;
  const exIndex =
    exPosition >= 0
      ? String(exPosition + 1).padStart(2, '0')
      : activeExercise?.difficulty
        ? String(activeExercise.difficulty).padStart(2, '0')
        : '01';
  const topicTitleClean = (activeTopic?.title || 'PLAYGROUND').replace(/^\d+\.\s*/, '');
  const subHeader = `${topicOrder}.${exIndex} / ${topicTitleClean.toUpperCase()}`;

  const syntaxBreakdown = activeExercise?.explanation?.syntaxBreakdown || [];
  const hints = activeExercise?.hints || [];
  const visibleHintsCount = Math.min(hints.length, Math.max(1, activeHintLevel + 1));
  const hasMoreHints = visibleHintsCount < hints.length;

  const starterPrompts = hasFailed
    ? [
      `Why is my solution for "${activeExercise?.title || 'this exercise'}" failing?`,
      'What edge case or syntax detail am I missing?',
    ]
    : [
      `Explain "${activeExercise?.title || 'this concept'}" with a simple example`,
      `How should I approach "${activeExercise?.title || 'this challenge'}"?`,
    ];

  return (
    <aside className="w-88 bg-[#0B0E14] text-[#F2F4F8] flex flex-col h-full select-none shrink-0 border-l border-[#121620]">
      {/* 1. Header with Concept & Discussion Tabs */}
      <div className="h-10 px-4 flex items-center space-x-6 border-b border-[#121620] shrink-0">
        <button
          onClick={() => setActiveTab('concept')}
          className={`text-xs font-semibold pb-1 transition-all cursor-pointer ${activeTab === 'concept'
            ? 'text-[#F2F4F8] border-b-2 border-[#3B82F6]'
            : 'text-[#737F94] hover:text-[#99A3B5]'
            }`}
        >
          Concept
        </button>
        <button
          onClick={() => setActiveTab('discussion')}
          className={`text-xs font-semibold pb-1 transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'discussion'
            ? 'text-[#F2F4F8] border-b-2 border-[#3B82F6]'
            : 'text-[#737F94] hover:text-[#99A3B5]'
            }`}
        >
          <span>Discussion</span>
          {discussionCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#182133] text-[#93C5FD] font-mono text-[10px]">
              {discussionCount}
            </span>
          )}
        </button>
      </div>

      {/* 2. Drawer Body (Scrollable) */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar text-xs">
        {activeTab === 'discussion' ? (
          /* Discussion View */
          <DiscussionPanel
            exerciseId={activeExercise?.id || ''}
            exerciseTitle={activeExercise?.title || 'this lesson'}
            topicTitle={topicTitleClean}
            onCountChange={setDiscussionCount}
          />
        ) : (
          <>
            {/* Top Section: Concept */}
            <section className="space-y-3">
              <span className="text-[10px] font-mono font-semibold tracking-wider text-[#737F94] uppercase block">
                {subHeader}
              </span>

              <h2 className="text-base font-bold text-[#F2F4F8]">
                {activeExercise?.title || 'Lesson Concept'}
              </h2>

              <p className="text-xs text-[#99A3B5] leading-relaxed">
                {renderInlineCode(
                  activeExercise?.explanation?.simple ||
                  'Read the challenge instructions below and test your solution.'
                )}
              </p>

              {/* Key Syntax Breakdown Card */}
              {syntaxBreakdown.length > 0 && (
                <div className="bg-[#121620] rounded-[10px] p-3 space-y-2">
                  {syntaxBreakdown.map((item, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <code className="font-mono text-[11px] text-[#93C5FD] block break-all">
                        {item.token}
                      </code>
                      <p className="text-[11px] text-[#99A3B5] leading-snug">{item.meaning}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeExercise && (
                <div>
                  <button
                    type="button"
                    onClick={() => setIsReadmeOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
                    title="Open a plain-English explanation for this lesson"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Read more</span>
                  </button>
                </div>
              )}

              {/* YOUR CHALLENGE Section */}
              <div className="pt-1">
                <span className="text-[10px] font-bold tracking-wider text-[#737F94] uppercase block">
                  YOUR CHALLENGE
                </span>
                <p className="text-xs text-[#F2F4F8] mt-1 leading-relaxed">
                  {renderInlineCode(
                    activeExercise?.instructions ||
                    'Complete the exercise in the editor and run tests to verify.'
                  )}
                </p>

                {/* Progressive Hints Card */}
                {hints.length > 0 && (
                  <div className="bg-[#121620] rounded-[10px] p-3 mt-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400/90">
                        <Lightbulb className="w-3 h-3" />
                        Hint {visibleHintsCount} of {hints.length}
                      </span>
                      {hasMoreHints && (
                        <button
                          type="button"
                          onClick={() => setActiveHintLevel((prev) => prev + 1)}
                          className="text-[11px] font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors cursor-pointer"
                        >
                          Show next hint →
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {hints.slice(0, visibleHintsCount).map((hint, idx) => (
                        <p key={hint.level || idx} className="text-xs text-[#99A3B5] leading-relaxed">
                          {visibleHintsCount > 1 && (
                            <span className="text-[#737F94] font-mono mr-1.5">{idx + 1}.</span>
                          )}
                          {renderInlineCode(hint.text)}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Bottom Section: Socratic Mentor */}
            <section className="pt-2 border-t border-[#121620] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-[#3B82F6]">Socratic mentor</h3>
                  <p className="text-[11px] text-[#737F94] mt-0.5">A nudge in the right direction.</p>
                </div>
                <span className="text-[10px] font-mono font-bold text-[#3B82F6] px-1.5 py-0.5 rounded-[4px] border border-[#3B82F6]/30 bg-[#3B82F6]/10">
                  AI
                </span>
              </div>

              {/* Conversation Messages Thread */}
              <div className="space-y-2 pt-1">
                {chatMessages.length === 0 ? (
                  /* Contextual Starter Prompt Chips */
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#737F94]">
                      {hasFailed
                        ? 'Stuck on an error? Ask the mentor for a nudge:'
                        : 'Need help getting started? Try a quick question:'}
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {starterPrompts.map((prompt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={isAskingAi}
                          onClick={() => askAiMentor(prompt)}
                          className="text-left bg-[#121620] hover:bg-[#182133] border border-[#1E273B] rounded-[10px] p-2.5 text-xs text-[#E2E8F0] hover:text-white transition-colors flex items-start gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#3B82F6] shrink-0 mt-0.5" />
                          <span className="leading-snug">{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  /* Live user chat thread */
                  chatMessages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    const paragraphs = splitMentorParagraphs(msg.text);

                    return (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-[10px] text-xs leading-relaxed ${isUser
                          ? 'bg-[#121620] text-[#F2F4F8]'
                          : 'bg-[#121620]/60 text-[#99A3B5]'
                          }`}
                      >
                        {isUser ? (
                          <div className="whitespace-pre-wrap">{msg.text}</div>
                        ) : (
                          <div className="space-y-3">
                            {paragraphs.map((para, idx) => {
                              const parsed = parseMentorParagraph(para);
                              if (parsed.title) {
                                return (
                                  <div key={idx} className="space-y-1">
                                    <div className="font-semibold text-[#F2F4F8] text-[12.5px] leading-snug">
                                      {parsed.title}
                                    </div>
                                    {parsed.body && (
                                      <div className="text-[#99A3B5] leading-relaxed whitespace-pre-wrap">
                                        {parsed.body}
                                      </div>
                                    )}
                                  </div>
                                );
                              }
                              return (
                                <p key={idx} className="text-[#99A3B5] leading-relaxed whitespace-pre-wrap">
                                  {parsed.body}
                                </p>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {isAskingAi && (
                  <div className="bg-[#121620]/60 rounded-[10px] p-2.5 text-xs text-[#737F94] animate-pulse">
                    Thinking through a helpful question...
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Chat Input Form */}
              <form onSubmit={handleSendQuestion} className="pt-1">
                <div className="bg-[#121620] rounded-[10px] px-3 py-2 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    placeholder="Ask a question..."
                    disabled={isAskingAi}
                    className="w-full bg-transparent text-xs text-[#F2F4F8] placeholder-[#737F94] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!questionInput.trim() || isAskingAi}
                    className="w-5 h-5 rounded-[6px] bg-[#1E2536] hover:bg-[#3B82F6] text-[#F2F4F8] disabled:opacity-40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    title="Send question to Socratic Mentor"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-[11px] text-[#737F94] text-center mt-1.5">
                  Guidance, not the solution.
                </div>
              </form>
            </section>
          </>
        )
        }
      </div >
      <LessonReadmeModal
        isOpen={isReadmeOpen}
        exercise={activeExercise}
        topic={activeTopic}
        onClose={() => setIsReadmeOpen(false)}
      />
    </aside >
  );
};
