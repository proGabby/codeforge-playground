import { Client } from '@libsql/client';

export interface DiscussionComment {
  id: number;
  exerciseId: string;
  parentId: number | null;
  authorName: string;
  body: string;
  isSpoiler: boolean;
  upvotes: number;
  hasUpvoted: boolean;
  isOwner: boolean;
  createdAt: string;
}

export class DiscussionStore {
  public static deriveAuthorName(email: string): string {
    const localPart = (email || '').split('@')[0] || 'learner';
    const cleaned = localPart.replace(/[^a-zA-Z0-9._-]/g, '');
    return cleaned.slice(0, 24) || 'learner';
  }

  public static async getComments(
    client: Client,
    exerciseId: string,
    viewerEmail?: string | null
  ): Promise<DiscussionComment[]> {
    const normalizedViewer = viewerEmail ? viewerEmail.trim().toLowerCase() : null;

    const commentsRes = await client.execute({
      sql: `SELECT id, exercise_id, parent_id, author_email, author_name, body, is_spoiler, upvotes, created_at
            FROM lesson_comments
            WHERE exercise_id = ?
            ORDER BY created_at DESC, id DESC`,
      args: [exerciseId],
    });

    const votedIds = new Set<number>();
    if (normalizedViewer && commentsRes.rows.length > 0) {
      const votesRes = await client.execute({
        sql: `SELECT v.comment_id
              FROM lesson_comment_votes v
              INNER JOIN lesson_comments c ON c.id = v.comment_id
              WHERE c.exercise_id = ? AND v.email = ?`,
        args: [exerciseId, normalizedViewer],
      });
      for (const row of votesRes.rows) {
        votedIds.add(Number(row.comment_id));
      }
    }

    return commentsRes.rows.map((row) => {
      const id = Number(row.id);
      const authorEmail = String(row.author_email || '').toLowerCase();
      return {
        id,
        exerciseId: String(row.exercise_id),
        parentId: row.parent_id !== null && row.parent_id !== undefined ? Number(row.parent_id) : null,
        authorName: String(row.author_name || 'learner'),
        body: String(row.body || ''),
        isSpoiler: Number(row.is_spoiler || 0) === 1,
        upvotes: Number(row.upvotes || 0),
        hasUpvoted: votedIds.has(id),
        isOwner: Boolean(normalizedViewer && authorEmail === normalizedViewer),
        createdAt: String(row.created_at || ''),
      };
    });
  }

  public static async addComment(
    client: Client,
    params: {
      exerciseId: string;
      parentId?: number | null;
      email: string;
      body: string;
      isSpoiler?: boolean;
    }
  ): Promise<DiscussionComment> {
    const authorName = this.deriveAuthorName(params.email);
    const parentId = params.parentId ?? null;
    const isSpoiler = params.isSpoiler ? 1 : 0;

    const insertRes = await client.execute({
      sql: `INSERT INTO lesson_comments (exercise_id, parent_id, author_email, author_name, body, is_spoiler)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [params.exerciseId, parentId, params.email, authorName, params.body, isSpoiler],
    });

    const insertedId = Number(insertRes.lastInsertRowid || 0);
    const rowRes = await client.execute({
      sql: `SELECT id, exercise_id, parent_id, author_name, body, is_spoiler, upvotes, created_at
            FROM lesson_comments
            WHERE id = ?`,
      args: [insertedId],
    });

    const row = rowRes.rows[0];
    return {
      id: Number(row?.id || insertedId),
      exerciseId: params.exerciseId,
      parentId,
      authorName,
      body: params.body,
      isSpoiler: Boolean(params.isSpoiler),
      upvotes: Number(row?.upvotes || 0),
      hasUpvoted: false,
      isOwner: true,
      createdAt: String(row?.created_at || new Date().toISOString()),
    };
  }

  public static async toggleVote(
    client: Client,
    params: { commentId: number; email: string }
  ): Promise<{ upvotes: number; hasUpvoted: boolean } | null> {
    const existingComment = await client.execute({
      sql: `SELECT id, upvotes FROM lesson_comments WHERE id = ?`,
      args: [params.commentId],
    });
    if (existingComment.rows.length === 0) return null;

    const existingVote = await client.execute({
      sql: `SELECT 1 FROM lesson_comment_votes WHERE comment_id = ? AND email = ?`,
      args: [params.commentId, params.email],
    });

    let hasUpvoted: boolean;
    if (existingVote.rows.length > 0) {
      await client.execute({
        sql: `DELETE FROM lesson_comment_votes WHERE comment_id = ? AND email = ?`,
        args: [params.commentId, params.email],
      });
      await client.execute({
        sql: `UPDATE lesson_comments SET upvotes = MAX(0, upvotes - 1) WHERE id = ?`,
        args: [params.commentId],
      });
      hasUpvoted = false;
    } else {
      await client.execute({
        sql: `INSERT INTO lesson_comment_votes (comment_id, email) VALUES (?, ?)`,
        args: [params.commentId, params.email],
      });
      await client.execute({
        sql: `UPDATE lesson_comments SET upvotes = upvotes + 1 WHERE id = ?`,
        args: [params.commentId],
      });
      hasUpvoted = true;
    }

    const updated = await client.execute({
      sql: `SELECT upvotes FROM lesson_comments WHERE id = ?`,
      args: [params.commentId],
    });

    return {
      upvotes: Number(updated.rows[0]?.upvotes || 0),
      hasUpvoted,
    };
  }

  public static async deleteComment(
    client: Client,
    params: { commentId: number; email: string }
  ): Promise<boolean> {
    const existing = await client.execute({
      sql: `SELECT author_email FROM lesson_comments WHERE id = ?`,
      args: [params.commentId],
    });
    if (existing.rows.length === 0) return false;

    const ownerEmail = String(existing.rows[0].author_email || '').toLowerCase();
    if (ownerEmail !== params.email.toLowerCase()) {
      return false;
    }

    // Delete child replies' votes and child replies, then this comment's votes and the comment
    await client.execute({
      sql: `DELETE FROM lesson_comment_votes WHERE comment_id IN (SELECT id FROM lesson_comments WHERE parent_id = ?)`,
      args: [params.commentId],
    });
    await client.execute({
      sql: `DELETE FROM lesson_comments WHERE parent_id = ?`,
      args: [params.commentId],
    });
    await client.execute({
      sql: `DELETE FROM lesson_comment_votes WHERE comment_id = ?`,
      args: [params.commentId],
    });
    await client.execute({
      sql: `DELETE FROM lesson_comments WHERE id = ?`,
      args: [params.commentId],
    });

    return true;
  }
}
