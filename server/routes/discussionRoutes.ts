import { Router } from 'express';
import { TursoStore } from '../store/TursoStore';

export const discussionRouter = Router();

// Get all comments for an exercise
discussionRouter.get('/discussions/:exerciseId', async (req, res) => {
  const exerciseId = String(req.params.exerciseId || '').trim();
  const viewerEmail = req.query.email ? String(req.query.email).trim() : null;

  if (!exerciseId) {
    return res.status(400).json({ error: 'exerciseId is required' });
  }

  try {
    const comments = await TursoStore.getDiscussionComments(exerciseId, viewerEmail);
    res.json({ comments });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load comments' });
  }
});

// Post a comment or 1-level reply
discussionRouter.post('/discussions/:exerciseId', async (req, res) => {
  const exerciseId = String(req.params.exerciseId || '').trim();
  const { email, body, parentId, isSpoiler } = req.body || {};

  if (!exerciseId) {
    return res.status(400).json({ error: 'exerciseId is required' });
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email is required to post a comment' });
  }

  const trimmedBody = typeof body === 'string' ? body.trim() : '';
  if (!trimmedBody) {
    return res.status(400).json({ error: 'Comment body cannot be empty' });
  }
  if (trimmedBody.length > 1500) {
    return res.status(400).json({ error: 'Comment must be 1500 characters or fewer' });
  }

  try {
    const comment = await TursoStore.addDiscussionComment({
      exerciseId,
      parentId: parentId ? Number(parentId) : null,
      email: email.trim(),
      body: trimmedBody,
      isSpoiler: Boolean(isSpoiler),
    });
    res.status(201).json({ comment });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to post comment' });
  }
});

// Toggle upvote on a comment
discussionRouter.post('/discussions/:commentId/vote', async (req, res) => {
  const commentId = Number(req.params.commentId);
  const { email } = req.body || {};

  if (!Number.isFinite(commentId) || commentId <= 0) {
    return res.status(400).json({ error: 'Invalid commentId' });
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email is required to vote' });
  }

  try {
    const result = await TursoStore.toggleDiscussionVote({
      commentId,
      email: email.trim(),
    });
    if (!result) {
      return res.status(404).json({ error: 'Comment not found' });
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update vote' });
  }
});

// Delete a user's own comment
discussionRouter.delete('/discussions/:commentId', async (req, res) => {
  const commentId = Number(req.params.commentId);
  const { email } = req.body || {};

  if (!Number.isFinite(commentId) || commentId <= 0) {
    return res.status(400).json({ error: 'Invalid commentId' });
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email is required to delete a comment' });
  }

  try {
    const deleted = await TursoStore.deleteDiscussionComment({
      commentId,
      email: email.trim(),
    });
    if (!deleted) {
      return res.status(403).json({ error: 'Comment not found or unauthorized' });
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete comment' });
  }
});
