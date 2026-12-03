import { Client } from '@libsql/client';

export interface CachedLessonReadme {
  exerciseId: string;
  languageId: string;
  title: string;
  content: string;
  wordCount: number;
  source: string;
  updatedAt: string;
}

export class LessonReadmeStore {
  public static async getReadme(
    client: Client,
    exerciseId: string
  ): Promise<CachedLessonReadme | null> {
    try {
      const res = await client.execute({
        sql: `SELECT exercise_id, language_id, title, content, word_count, source, updated_at
              FROM lesson_readmes
              WHERE exercise_id = ?`,
        args: [exerciseId],
      });

      if (res.rows.length === 0) return null;

      const row = res.rows[0];
      return {
        exerciseId: String(row.exercise_id),
        languageId: String(row.language_id),
        title: String(row.title),
        content: String(row.content),
        wordCount: Number(row.word_count || 0),
        source: String(row.source || 'gemini'),
        updatedAt: String(row.updated_at || ''),
      };
    } catch (err) {
      console.error('[LessonReadmeStore] Error reading cached readme:', err);
      return null;
    }
  }

  public static async saveReadme(
    client: Client,
    params: {
      exerciseId: string;
      languageId: string;
      title: string;
      content: string;
      wordCount: number;
      source?: string;
    }
  ): Promise<boolean> {
    try {
      await client.execute({
        sql: `INSERT INTO lesson_readmes (exercise_id, language_id, title, content, word_count, source, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(exercise_id) DO UPDATE SET
                language_id = excluded.language_id,
                title = excluded.title,
                content = excluded.content,
                word_count = excluded.word_count,
                source = excluded.source,
                updated_at = CURRENT_TIMESTAMP`,
        args: [
          params.exerciseId,
          params.languageId,
          params.title,
          params.content,
          params.wordCount,
          params.source || 'gemini',
        ],
      });
      return true;
    } catch (err) {
      console.error('[LessonReadmeStore] Error saving readme:', err);
      return false;
    }
  }
}
