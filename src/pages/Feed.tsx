import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { PostCard } from '@/components/feed/PostCard';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Loader2, PlusSquare, Users } from 'lucide-react';
import { PostWithDetails } from '@/types/database';

export default function Feed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  const fetchFeed = async () => {
    if (!user) return;
    
    // First get who the user follows
    const { data: followsData } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', user.id);

    const followingUserIds = followsData?.map(f => f.following_id) || [];
    setFollowingIds(followingUserIds);
    
    // Include user's own posts and posts from people they follow
    const allUserIds = [...followingUserIds, user.id];
    
    if (allUserIds.length === 0) {
      setPosts([]);
      setLoading(false);
      return;
    }

    // Fetch posts with profiles, likes, and comments
    const { data: postsData, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles!posts_user_id_fkey(*),
        likes(*),
        comments(*, profiles(*))
      `)
      .in('user_id', allUserIds)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Error fetching feed:', error);
      setLoading(false);
      return;
    }

    // Transform data to include computed fields
    const transformedPosts: PostWithDetails[] = (postsData || []).map(post => ({
      ...post,
      profiles: post.profiles,
      likes: post.likes || [],
      comments: post.comments || [],
      likes_count: post.likes?.length || 0,
      comments_count: post.comments?.length || 0,
      is_liked: post.likes?.some((like: { user_id: string }) => like.user_id === user.id) || false,
    }));

    setPosts(transformedPosts);
    setLoading(false);
  };

  useEffect(() => {
    fetchFeed();
  }, [user]);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-coral" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container max-w-lg mx-auto py-6 px-4">
        {posts.length === 0 ? (
          <div className="text-center py-16 animate-fade-in">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-secondary flex items-center justify-center">
              <Users className="h-10 w-10 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-display font-semibold mb-2">Your feed is empty</h2>
            <p className="text-muted-foreground mb-6">
              {followingIds.length === 0 
                ? "Start following people to see their posts here!" 
                : "Create your first post to get started!"}
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="coral" asChild>
                <Link to="/create">
                  <PlusSquare className="h-4 w-4 mr-2" />
                  Create Post
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/explore">
                  <Users className="h-4 w-4 mr-2" />
                  Find People
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onLikeChange={fetchFeed} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
