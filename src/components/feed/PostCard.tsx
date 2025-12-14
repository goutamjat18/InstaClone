import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, User } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { PostWithDetails } from '@/types/database';
import { cn } from '@/lib/utils';

interface PostCardProps {
  post: PostWithDetails;
  onLikeChange?: () => void;
}

export function PostCard({ post, onLikeChange }: PostCardProps) {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(post.is_liked);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleLike = async () => {
    if (!user) {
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
    
    onLikeChange?.();
  };

  const handleDoubleClick = () => {
    if (!isLiked) {
      handleLike();
    }
  };

  return (
    <article className="bg-card rounded-2xl shadow-card overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 p-4">
        <Link to={`/profile/${post.user_id}`}>
          <Avatar className="h-10 w-10 ring-2 ring-coral/20">
            <AvatarImage src={post.profiles?.avatar_url || undefined} />
            <AvatarFallback className="bg-secondary">
              <User className="h-5 w-5 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex-1 min-w-0">
          <Link 
            to={`/profile/${post.user_id}`}
            className="font-semibold text-foreground hover:text-primary transition-colors"
          >
            {post.profiles?.username}
          </Link>
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
          </p>
        </div>
      </div>

      {/* Image */}
      <div 
        className="relative aspect-square bg-muted cursor-pointer"
        onDoubleClick={handleDoubleClick}
      >
        <img
          src={post.image_url}
          alt={post.caption || 'Post image'}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>

      {/* Actions */}
      <div className="p-4">
        <div className="flex items-center gap-4 mb-3">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleLike}
            className="group"
          >
            <Heart 
              className={cn(
                "h-6 w-6 transition-all",
                isLiked && "fill-coral text-coral",
                isAnimating && "animate-heart-pop"
              )} 
            />
          </Button>
          <Button variant="ghost" size="icon-sm" asChild>
            <Link to={`/post/${post.id}`}>
              <MessageCircle className="h-6 w-6" />
            </Link>
          </Button>
        </div>

        <p className="font-semibold text-sm mb-1">
          {likesCount} {likesCount === 1 ? 'like' : 'likes'}
        </p>

        {post.caption && (
          <p className="text-sm">
            <Link 
              to={`/profile/${post.user_id}`}
              className="font-semibold mr-2 hover:text-primary transition-colors"
            >
              {post.profiles?.username}
            </Link>
            {post.caption}
          </p>
        )}

        {post.comments_count > 0 && (
          <Link 
            to={`/post/${post.id}`}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors mt-2 block"
          >
            View all {post.comments_count} comments
          </Link>
        )}
      </div>
    </article>
  );
}
