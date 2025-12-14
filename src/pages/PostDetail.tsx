import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { Loader2, Heart, User, ArrowLeft, Send, Trash2 } from 'lucide-react';
import { PostWithDetails, Comment, Profile } from '@/types/database';
import { cn } from '@/lib/utils';

export default function PostDetail() {
  const { postId } = useParams<{ postId: string }>();
  const { user } = useAuth();
  const [post, setPost] = useState<PostWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const fetchPost = async () => {
    if (!postId) return;

    const { data, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles!posts_user_id_fkey(*),
        likes(*),
        comments(*, profiles(*))
      `)
      .eq('id', postId)
      .maybeSingle();

    if (error || !data) {
      console.error('Error fetching post:', error);
      setLoading(false);
      return;
    }

    const transformedPost: PostWithDetails = {
      ...data,
      profiles: data.profiles,
      likes: data.likes || [],
      comments: (data.comments || []).sort((a: Comment, b: Comment) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
      likes_count: data.likes?.length || 0,
      comments_count: data.comments?.length || 0,
      is_liked: data.likes?.some((like: { user_id: string }) => like.user_id === user?.id) || false,
    };

    setPost(transformedPost);
    setIsLiked(transformedPost.is_liked);
    setLikesCount(transformedPost.likes_count);
    setLoading(false);
  };

  useEffect(() => {
    fetchPost();
  }, [postId, user]);

  const handleLike = async () => {
    if (!user || !post) {
      toast.error('Please login to like posts');
      return;
    }

    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 300);

    if (isLiked) {
      setIsLiked(false);
      setLikesCount((prev) => prev - 1);

      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('user_id', user.id)
        .eq('post_id', post.id);

      if (error) {
        setIsLiked(true);
        setLikesCount((prev) => prev + 1);
        toast.error('Failed to unlike post');
      }
    } else {
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);

      const { error } = await supabase
        .from('likes')
        .insert({ user_id: user.id, post_id: post.id });

      if (error) {
        setIsLiked(false);
        setLikesCount((prev) => prev - 1);
        toast.error('Failed to like post');
      }
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !post || !commentText.trim()) return;

    setSubmittingComment(true);

    const { error } = await supabase
      .from('comments')
      .insert({
        user_id: user.id,
        post_id: post.id,
        content: commentText.trim(),
      });

    if (error) {
      toast.error('Failed to add comment');
    } else {
      setCommentText('');
      toast.success('Comment added!');
      fetchPost();
    }

    setSubmittingComment(false);
  };

  const handleDeleteComment = async (commentId: string) => {
    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      toast.error('Failed to delete comment');
    } else {
      toast.success('Comment deleted');
      fetchPost();
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-coral" />
        </div>
      </Layout>
    );
  }

  if (!post) {
    return (
      <Layout>
        <div className="text-center py-16">
          <h2 className="text-xl font-semibold mb-2">Post not found</h2>
          <p className="text-muted-foreground">This post doesn't exist.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container max-w-4xl mx-auto py-6 px-4">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <h1 className="text-xl font-display font-semibold">Post</h1>
        </div>

        <div className="bg-card rounded-2xl shadow-card overflow-hidden animate-fade-in">
          <div className="grid md:grid-cols-2">
            {/* Image */}
            <div className="aspect-square bg-muted">
              <img
                src={post.image_url}
                alt={post.caption || 'Post'}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Details */}
            <div className="flex flex-col h-full max-h-[600px]">
              {/* Header */}
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <Link to={`/profile/${post.user_id}`}>
                  <Avatar className="h-10 w-10 ring-2 ring-coral/20">
                    <AvatarImage src={post.profiles?.avatar_url || undefined} />
                    <AvatarFallback className="bg-secondary">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </AvatarFallback>
                  </Avatar>
                </Link>
                <div>
                  <Link
                    to={`/profile/${post.user_id}`}
                    className="font-semibold hover:text-primary transition-colors"
                  >
                    {post.profiles?.username}
                  </Link>
                </div>
              </div>

              {/* Comments */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Caption */}
                {post.caption && (
                  <div className="flex gap-3">
                    <Link to={`/profile/${post.user_id}`}>
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={post.profiles?.avatar_url || undefined} />
                        <AvatarFallback className="bg-secondary">
                          <User className="h-4 w-4 text-muted-foreground" />
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div>
                      <p className="text-sm">
                        <Link
                          to={`/profile/${post.user_id}`}
                          className="font-semibold mr-2 hover:text-primary transition-colors"
                        >
                          {post.profiles?.username}
                        </Link>
                        {post.caption}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                )}

                {/* Comments List */}
                {post.comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3 group">
                    <Link to={`/profile/${comment.user_id}`}>
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={comment.profiles?.avatar_url || undefined} />
                        <AvatarFallback className="bg-secondary">
                          <User className="h-4 w-4 text-muted-foreground" />
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="flex-1">
                      <p className="text-sm">
                        <Link
                          to={`/profile/${comment.user_id}`}
                          className="font-semibold mr-2 hover:text-primary transition-colors"
                        >
                          {comment.profiles?.username}
                        </Link>
                        {comment.content}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    {user?.id === comment.user_id && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleDeleteComment(comment.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="p-4 border-t border-border">
                <div className="flex items-center gap-4 mb-3">
                  <Button variant="ghost" size="icon-sm" onClick={handleLike}>
                    <Heart
                      className={cn(
                        'h-6 w-6 transition-all',
                        isLiked && 'fill-coral text-coral',
                        isAnimating && 'animate-heart-pop'
                      )}
                    />
                  </Button>
                </div>
                <p className="font-semibold text-sm mb-3">
                  {likesCount} {likesCount === 1 ? 'like' : 'likes'}
                </p>

                {/* Comment Form */}
                {user && (
                  <form onSubmit={handleComment} className="flex gap-2">
                    <Input
                      placeholder="Add a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      type="submit"
                      variant="coral"
                      size="icon"
                      disabled={!commentText.trim() || submittingComment}
                    >
                      {submittingComment ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
