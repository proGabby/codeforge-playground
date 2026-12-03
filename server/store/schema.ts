import { Client } from '@libsql/client';

let schemaInitPromise: Promise<void> | null = null;

export async function initSchema(client: Client): Promise<void> {
  if (schemaInitPromise) return schemaInitPromise;

  schemaInitPromise = (async () => {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS users (
        email TEXT PRIMARY KEY,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
        streak_days INTEGER DEFAULT 1,
        total_time_spent INTEGER DEFAULT 0
      );
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS user_progress (
        email TEXT PRIMARY KEY,
        completed_exercise_ids TEXT DEFAULT '[]',
        failed_attempts_count TEXT DEFAULT '{}',
        hints_used_count TEXT DEFAULT '{}',
        unlocked_topic_ids TEXT DEFAULT '["go-hello-world"]',
        topic_progress TEXT DEFAULT '{}',
        weak_concepts TEXT DEFAULT '[]',
        last_active_topic_id TEXT DEFAULT 'go-hello-world',
        last_active_exercise_id TEXT DEFAULT 'go-hello-1',
        last_completed_date TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(email) REFERENCES users(email) ON DELETE CASCADE
      );
    `);

    // Safe migrations for newer columns
    try {
      await client.execute(`ALTER TABLE user_progress ADD COLUMN last_completed_date TEXT`);
    } catch {
      // Column already exists or table was just created
    }

    try {
      await client.execute(`ALTER TABLE user_progress ADD COLUMN completed_quiz_ids TEXT DEFAULT '[]'`);
    } catch {
      // Column already exists
    }

    try {
      await client.execute(`ALTER TABLE user_progress ADD COLUMN quiz_scores TEXT DEFAULT '{}'`);
    } catch {
      // Column already exists
    }

    try {
      await client.execute(`ALTER TABLE users ADD COLUMN xp INTEGER DEFAULT 0`);
    } catch {
      // Column already exists
    }

    await client.execute(`
      CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        exercise_id TEXT NOT NULL,
        code TEXT NOT NULL,
        passed INTEGER NOT NULL,
        execution_time_ms INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS exercise_state (
        email TEXT NOT NULL,
        exercise_id TEXT NOT NULL,
        code TEXT NOT NULL,
        status TEXT DEFAULT 'in_progress',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (email, exercise_id)
      );
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS lesson_readmes (
        exercise_id TEXT PRIMARY KEY,
        language_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        word_count INTEGER DEFAULT 0,
        source TEXT DEFAULT 'gemini',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS lesson_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exercise_id TEXT NOT NULL,
        parent_id INTEGER,
        author_email TEXT NOT NULL,
        author_name TEXT NOT NULL,
        body TEXT NOT NULL,
        is_spoiler INTEGER DEFAULT 0,
        upvotes INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.execute(`
      CREATE INDEX IF NOT EXISTS idx_lesson_comments_exercise
      ON lesson_comments (exercise_id, created_at);
    `);

    await client.execute(`
      CREATE TABLE IF NOT EXISTS lesson_comment_votes (
        comment_id INTEGER NOT NULL,
        email TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (comment_id, email)
      );
    `);

    console.log('[TursoStore] Database schema verified and ready.');
  })();

  return schemaInitPromise;
}

