import type { Exercise, Topic } from '../../src/types';
import { TursoStore } from '../store/TursoStore';

export interface LessonReadmeResponse {
  exerciseId: string;
  languageId: string;
  title: string;
  topicTitle: string;
  content: string;
  wordCount: number;
  cached: boolean;
  source: 'turso-cache' | 'gemini' | 'fallback';
}

const memoryCache = new Map<string, LessonReadmeResponse>();

export class LessonReadmeEngine {
  /**
   * Retrieves a cached 120-300 word plain-English lesson README from Turso,
   * or generates it once with Gemini and caches it for future learners.
   */
  public static async getOrGenerateReadme(
    exercise: Exercise,
    topic?: Topic
  ): Promise<LessonReadmeResponse> {
    const topicTitle = (topic?.title || 'Lesson').replace(/^\d+\.\s*/, '');

    // Check in-memory cache first
    const memHit = memoryCache.get(exercise.id);
    if (memHit) {
      return { ...memHit, cached: true };
    }

    // Check Turso persistent cache
    const dbHit = await TursoStore.getLessonReadme(exercise.id);
    if (dbHit && dbHit.content.trim().length > 0) {
      const cleaned = this.stripMarkdownTags(dbHit.content);
      const result: LessonReadmeResponse = {
        exerciseId: exercise.id,
        languageId: exercise.languageId || 'go',
        title: exercise.title,
        topicTitle,
        content: cleaned,
        wordCount: this.countWords(cleaned),
        cached: true,
        source: 'turso-cache',
      };
      memoryCache.set(exercise.id, result);
      return result;
    }

    // Generate with Gemini if API key is available
    const apiKey = process.env.GEMINI_API_KEY;
    let generatedText: string | null = null;

    if (apiKey) {
      try {
        generatedText = await this.callGemini(apiKey, exercise, topicTitle);
      } catch (err: any) {
        console.error('[LessonReadmeEngine] Gemini API error:', err.message);
      }
    }

    if (generatedText) {
      const cleaned = this.stripMarkdownTags(generatedText);
      const wordCount = this.countWords(cleaned);

      await TursoStore.saveLessonReadme({
        exerciseId: exercise.id,
        languageId: exercise.languageId || 'go',
        title: exercise.title,
        content: cleaned,
        wordCount,
        source: 'gemini',
      });

      const result: LessonReadmeResponse = {
        exerciseId: exercise.id,
        languageId: exercise.languageId || 'go',
        title: exercise.title,
        topicTitle,
        content: cleaned,
        wordCount,
        cached: false,
        source: 'gemini',
      };
      memoryCache.set(exercise.id, result);
      return result;
    }

    // Deterministic plain-English fallback (not saved to Turso so Gemini can populate later)
    const fallback = this.stripMarkdownTags(this.buildFallbackContent(exercise));
    return {
      exerciseId: exercise.id,
      languageId: exercise.languageId || 'go',
      title: exercise.title,
      topicTitle,
      content: fallback,
      wordCount: this.countWords(fallback),
      cached: false,
      source: 'fallback',
    };
  }

  private static async callGemini(
    apiKey: string,
    exercise: Exercise,
    topicTitle: string
  ): Promise<string | null> {
    const prompt = `You are a friendly, clear programming tutor writing a short "Read Me" lesson note for a developer.

LESSON DETAILS:
- Language: ${exercise.languageId}
- Topic: ${topicTitle}
- Lesson Title: ${exercise.title}
- Difficulty: ${exercise.difficultyLabel || exercise.difficulty}
- Concept: ${exercise.concept}
- Challenge Instructions: ${exercise.instructions}
- Summary: ${exercise.explanation?.simple || ''}
- Why it works: ${exercise.explanation?.whyItWorks || ''}
- Under the hood: ${exercise.explanation?.underTheHood || ''}

STRICT REQUIREMENTS:
1. Length: Write between 120 and 300 words total (shorter for simple syntax lessons, closer to 250-300 words for intermediate/advanced concepts).
2. Tone: Use simple, everyday English. Explain things the way a helpful senior teammate would over coffee, using a quick real-world analogy if it helps.
3. NO MARKDOWN TAGS: Do NOT use any markdown characters anywhere. No #, ##, **, *, backticks (\`), triple backtick code fences, or bullet dashes (- ).
4. Formatting: Organize the text into 3 or 4 short sections. Put each section title on its own line, followed by a short 2-3 sentence paragraph, with a blank line between sections. Use these plain section titles:
What This Is
Why It Matters
How It Works
Watch Out For

5. Do NOT give away the exact copy-paste solution to the exercise; explain the concept so the learner can solve it confidently.`;

    const models = ['gemini-2.5-flash', 'gemini-flash-latest'];

    for (const model of models) {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 900,
            temperature: 0.35,
          },
        }),
      });

      if (!res.ok) continue;

      const data: any = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text && text.trim().length > 0) {
        return text.trim();
      }
    }

    return null;
  }

  private static buildFallbackContent(exercise: Exercise): string {
    const sections: string[] = [];

    sections.push('What This Is');
    sections.push(
      exercise.explanation?.simple ||
      `This lesson introduces ${exercise.title}, a core building block in ${exercise.languageId}.`
    );

    if (exercise.explanation?.whyItWorks) {
      sections.push('How It Works');
      sections.push(exercise.explanation.whyItWorks);
    }

    if (exercise.explanation?.underTheHood) {
      sections.push('Behind the Scenes');
      sections.push(exercise.explanation.underTheHood);
    }

    if (exercise.hints && exercise.hints.length > 0) {
      sections.push('Tip for This Challenge');
      sections.push(exercise.hints[0].text);
    }

    return sections.join('\n\n');
  }

  /** Strips any accidental markdown syntax so the output is pure, clean plain text. */
  private static stripMarkdownTags(raw: string): string {
    if (!raw) return '';
    return raw
      .replace(/```[a-zA-Z]*\n?([\s\S]*?)```/g, '$1')
      .replace(/^\s{0,3}#{1,6}\s*/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/gm, '$1$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-*•]\s+/gm, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private static countWords(text: string): number {
    return text.trim().split(/\s+/).filter(Boolean).length;
  }
}
