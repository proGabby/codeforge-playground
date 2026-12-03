import React from 'react';
import { Terminal, Sparkles, Award, Cloud } from 'lucide-react';

export const FeedbackLoopSection: React.FC = () => {
  const cards = [
    {
      num: '01 / RUNTIMES',
      icon: Terminal,
      title: 'Real code. Real diagnostics.',
      description:
      'Run Go, Python, JavaScript, and TypeScript against actual compilers and test suites—not toy browser simulations.',
      meta: 'go test · pytest · Node 22',
    },
    {
      num: '02 / MENTOR & GUIDES',
      icon: Sparkles,
      title: 'A mentor, not a spoiler.',
      description:
      'Get Socratic nudges when you are stuck, plus one-click Read more guides written in simple everyday English.',
      meta: '"What does this function return?"',
    },
    {
      num: '03 / CONCEPT QUIZZES',
      icon: Award,
      title: 'Fix weak spots on the spot.',
      description:
      'Test your intuition in System Design, Concurrency, Databases, Networking, and DevOps with instant remediation guides.',
      meta: '5 engineering domains · +50 XP',
    },
    {
      num: '04 / CLOUD SYNC',
      icon: Cloud,
      title: 'Pick up on any browser.',
      description:
        'Save your solved exercises, streaks, and code drafts with just an email. No heavy onboarding or password wall.',
      meta: 'Instant cross-browser sync',
    },
  ];

  return (
    <section id="features" className="py-16 px-4 sm:px-6 max-w-6xl mx-auto">
      {/* Header Eyebrow */}
      <span className="text-[10px] font-mono uppercase tracking-widest text-[#737F94] block mb-2 select-none">
        WHY CODEFORGE STANDS OUT
      </span>

      {/* Main Row */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-7">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2F4F8]">
          The feedback loop is the curriculum.
        </h2>
        <span className="text-xs text-[#737F94] font-normal tracking-wide">
          Write. Run. Understand. Repeat.
        </span>
      </div>

        {/* 4 Feature Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c, i) => {
            const Icon = c.icon;
            return (
              <div
                key={i}
                className="bg-[#121620] rounded-[10px] p-6 flex flex-col justify-between transition-all duration-200 hover:bg-[#151A26]"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#737F94]">
                    <span>{c.num}</span>
                    <Icon className="w-4 h-4 text-[#737F94]" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#F2F4F8] mt-4 tracking-tight">
                    {c.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#99A3B5] leading-relaxed mt-2 font-normal">
                    {c.description}
                  </p>
                </div>

                <div className="mt-8 pt-2">
                  <span className="text-[11px] font-mono text-[#737F94] block">
                    {c.meta}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
    </section>
  );
};
