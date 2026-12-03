import React, { useState, useEffect, useMemo } from 'react';
import { ThumbsUp, MessageSquare, Trash2, Eye, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';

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

interface DiscussionPanelProps {
  exerciseId: string;
  exerciseTitle: string;
  topicTitle: string;
  onCountChange?: (count: number) => void;
}

function formatRelativeTime(isoOrSql: string): string {
  if (!isoOrSql) return 'just now';
  const normalized = isoOrSql.includes('T') ? isoOrSql : isoOrSql.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return 'just now';

  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export const DiscussionPanel: React.FC<DiscussionPanelProps> = ({
  exerciseId,
  exerciseTitle,
  topicTitle,
  onCountChange,
}) => {
  const { userEmail, setShowEmailModal } = useApp();

  const [comments, setComments] = useState<DiscussionComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'top'>('newest');
  const [newBody, setNewBody] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [revealedSpoilers, setRevealedSpoilers] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!exerciseId) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const query = userEmail ? `?email=${encodeURIComponent(userEmail)}` : '';
    fetch(`/api/discussions/${encodeURIComponent(exerciseId)}${query}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load discussions');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          const list: DiscussionComment[] = data.comments || [];
          setComments(list);
          onCountChange?.(list.length);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load comments');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [exerciseId, userEmail, onCountChange]);

  const topLevelComments = useMemo(() => {
    const roots = comments.filter((c) => c.parentId === null);
    if (sortBy === 'top') {
      return [...roots].sort((a, b) => b.upvotes - a.upvotes || b.id - a.id);
    }
    return [...roots].sort((a, b) => b.id - a.id);
  }, [comments, sortBy]);

  const repliesByParent = useMemo(() => {
    const map = new Map<number, DiscussionComment[]>();
    for (const c of comments) {
      if (c.parentId !== null) {
        const arr = map.get(c.parentId) || [];
        arr.push(c);
        map.set(c.parentId, arr);
      }
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.id - b.id);
    }
    return map;
  }, [comments]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) {
      setShowEmailModal(true);
      return;
    }
    const trimmed = newBody.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/discussions/${encodeURIComponent(exerciseId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, body: trimmed, isSpoiler }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post');
      setComments((prev) => {
        const next = [data.comment, ...prev];
        onCountChange?.(next.length);
        return next;
      });
      setNewBody('');
      setIsSpoiler(false);
    } catch (err: any) {
      setError(err.message || 'Failed to post comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplySubmit = async (parentId: number) => {
    if (!userEmail) {
      setShowEmailModal(true);
      return;
    }
    const trimmed = replyBody.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/discussions/${encodeURIComponent(exerciseId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, body: trimmed, parentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post reply');
      setComments((prev) => {
        const next = [...prev, data.comment];
        onCountChange?.(next.length);
        return next;
      });
      setReplyBody('');
      setReplyingToId(null);
    } catch (err: any) {
      setError(err.message || 'Failed to post reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleVote = async (commentId: number) => {
    if (!userEmail) {
      setShowEmailModal(true);
      return;
    }
    try {
      const res = await fetch(`/api/discussions/${commentId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      const data = await res.json();
      if (!res.ok) return;
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, upvotes: data.upvotes, hasUpvoted: data.hasUpvoted } : c
        )
      );
    } catch (err) {
      console.error('Vote toggle failed:', err);
    }
  };

  const handleDelete = async (commentId: number) => {
    if (!userEmail) return;
    if (!window.confirm('Delete this comment?')) return;
    try {
      const res = await fetch(`/api/discussions/${commentId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail }),
      });
      if (!res.ok) return;
      setComments((prev) => {
        const next = prev.filter((c) => c.id !== commentId && c.parentId !== commentId);
        onCountChange?.(next.length);
        return next;
      });
    } catch (err) {
      console.error('Delete comment failed:', err);
    }
  };

  const revealSpoiler = (id: number) => {
    setRevealedSpoilers((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-xs font-bold text-[#F2F4F8]">Community Discussion</h3>
        <p className="text-[11px] text-[#99A3B5] leading-relaxed">
          Discuss <span className="text-[#F2F4F8] font-medium">{exerciseTitle}</span> ({topicTitle})
          with fellow learners.
        </p>
      </div>

      {/* Composer */}
      <form onSubmit={handlePost} className="bg-[#121620] rounded-[10px] p-3 space-y-2.5 border border-[#1E273B]">
        <textarea
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          placeholder={
            userEmail
              ? 'Ask a question or share an insight...'
              : 'Sign in with email to join the discussion...'
          }
          rows={2}
          maxLength={1500}
          className="w-full bg-transparent text-xs text-[#F2F4F8] placeholder-[#737F94] outline-none resize-none leading-relaxed"
        />
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#182133]">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#737F94] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isSpoiler}
              onChange={(e) => setIsSpoiler(e.target.checked)}
              className="rounded border-[#2A354D] bg-[#0B0E14] accent-[#3B82F6]"
            />
            <span>Spoiler / hint</span>
          </label>
          <button
            type="submit"
            disabled={isSubmitting || (Boolean(userEmail) && !newBody.trim())}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[7px] bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Send className="w-3 h-3" />
            <span>{userEmail ? (isSubmitting ? 'Posting...' : 'Post') : 'Sign in to post'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-2.5 rounded-[8px] bg-red-950/30 border border-red-500/30 text-[11px] text-red-300">
          {error}
        </div>
      )}

      {/* Sort & Count Bar */}
      {comments.length > 0 && (
        <div className="flex items-center justify-between text-[11px] text-[#737F94]">
          <span>
            {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortBy('newest')}
              className={`cursor-pointer ${sortBy === 'newest' ? 'text-[#F2F4F8] font-semibold' : 'hover:text-[#99A3B5]'}`}
            >
              Newest
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setSortBy('top')}
              className={`cursor-pointer ${sortBy === 'top' ? 'text-[#F2F4F8] font-semibold' : 'hover:text-[#99A3B5]'}`}
            >
              Top
            </button>
          </div>
        </div>
      )}

      {/* Comments Thread */}
      {isLoading ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-16 bg-[#121620] rounded-[10px]" />
          <div className="h-16 bg-[#121620] rounded-[10px]" />
        </div>
      ) : topLevelComments.length === 0 ? (
        <div className="p-3.5 bg-[#121620] rounded-[10px] text-xs text-[#737F94] text-center">
          No comments yet on this lesson. Be the first to start a discussion!
        </div>
      ) : (
        <div className="space-y-2.5">
          {topLevelComments.map((comment) => {
            const replies = repliesByParent.get(comment.id) || [];
            const isHiddenSpoiler = comment.isSpoiler && !revealedSpoilers.has(comment.id);

            return (
              <div key={comment.id} className="bg-[#121620] rounded-[10px] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-semibold text-[#F2F4F8] truncate">
                      {comment.authorName}
                    </span>
                    <span className="text-[10px] text-[#737F94]">
                      · {formatRelativeTime(comment.createdAt)}
                    </span>
                  </div>
                  {comment.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(comment.id)}
                      className="text-[#737F94] hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete comment"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {isHiddenSpoiler ? (
                  <button
                    type="button"
                    onClick={() => revealSpoiler(comment.id)}
                    className="w-full py-2 px-2.5 rounded-[7px] bg-[#0B0E14] border border-[#1E273B] text-[11px] text-amber-300/90 hover:text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Contains spoiler/hint — click to reveal</span>
                  </button>
                ) : (
                  <p className="text-xs text-[#CBD5E1] leading-relaxed whitespace-pre-wrap break-words">
                    {comment.body}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggleVote(comment.id)}
                    className={`inline-flex items-center gap-1 text-[11px] transition-colors cursor-pointer ${
                      comment.hasUpvoted
                        ? 'text-[#3B82F6] font-semibold'
                        : 'text-[#737F94] hover:text-[#CBD5E1]'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>{comment.upvotes}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!userEmail) {
                        setShowEmailModal(true);
                        return;
                      }
                      setReplyingToId(replyingToId === comment.id ? null : comment.id);
                      setReplyBody('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#737F94] hover:text-[#CBD5E1] transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>Reply</span>
                  </button>
                </div>

                {/* Inline Reply Box */}
                {replyingToId === comment.id && (
                  <div className="pt-2 pl-2.5 border-l-2 border-[#1E273B] space-y-2">
                    <textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={`Reply to ${comment.authorName}...`}
                      rows={2}
                      maxLength={1500}
                      autoFocus
                      className="w-full bg-[#0B0E14] rounded-[7px] p-2 text-xs text-[#F2F4F8] placeholder-[#737F94] outline-none resize-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyingToId(null)}
                        className="text-[11px] text-[#737F94] hover:text-[#F2F4F8] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!replyBody.trim() || isSubmitting}
                        onClick={() => handleReplySubmit(comment.id)}
                        className="px-2.5 py-1 rounded-[6px] bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                )}

                {/* 1-Level Nested Replies */}
                {replies.length > 0 && (
                  <div className="pt-2 pl-3 border-l-2 border-[#1E273B] space-y-2">
                    {replies.map((reply) => (
                      <div key={reply.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-semibold text-[#E2E8F0] truncate">
                              {reply.authorName}
                            </span>
                            <span className="text-[10px] text-[#737F94]">
                              · {formatRelativeTime(reply.createdAt)}
                            </span>
                          </div>
                          {reply.isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDelete(reply.id)}
                              className="text-[#737F94] hover:text-red-400 transition-colors cursor-pointer"
                              title="Delete reply"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#99A3B5] leading-relaxed whitespace-pre-wrap break-words">
                          {reply.body}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleToggleVote(reply.id)}
                          className={`inline-flex items-center gap-1 text-[10px] transition-colors cursor-pointer ${
                            reply.hasUpvoted
                              ? 'text-[#3B82F6] font-semibold'
                              : 'text-[#737F94] hover:text-[#CBD5E1]'
                          }`}
                        >
                          <ThumbsUp className="w-2.5 h-2.5" />
                          <span>{reply.upvotes}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
