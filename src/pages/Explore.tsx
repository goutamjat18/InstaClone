import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Loader2, User, Search, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Profile } from '@/types/database';

interface UserWithFollowStatus extends Profile {
  isFollowing: boolean;
}

export default function Explore() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserWithFollowStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [followLoading, setFollowLoading] = useState<string | null>(null);

  const fetchUsers = async () => {
    if (!user) return;

    // Get all profiles except current user
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching users:', error);
      setLoading(false);
      return;
    }

    // Get who the current user follows
    const { data: follows } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', user.id);

    const followingIds = new Set(follows?.map((f) => f.following_id) || []);

    const usersWithStatus: UserWithFollowStatus[] = (profiles || []).map((profile) => ({
      ...profile,
      isFollowing: followingIds.has(profile.id),
    }));

    setUsers(usersWithStatus);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, [user]);

  const handleFollow = async (userId: string, isCurrentlyFollowing: boolean) => {
    if (!user) return;

    setFollowLoading(userId);

    if (isCurrentlyFollowing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', userId);

      if (error) {
        toast.error('Failed to unfollow');
      } else {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, isFollowing: false } : u))
        );
        toast.success('Unfollowed');
      }
    } else {
      const { error } = await supabase
        .from('follows')
        .insert({ follower_id: user.id, following_id: userId });

      if (error) {
        toast.error('Failed to follow');
      } else {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, isFollowing: true } : u))
        );
        toast.success('Following!');
      }
    }

    setFollowLoading(null);
  };

  const filteredUsers = users.filter(
    (u) =>
      u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <h1 className="text-2xl font-display font-bold">Find People</h1>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Users List */}
        <div className="bg-card rounded-2xl shadow-card divide-y divide-border animate-fade-in">
          {filteredUsers.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No users found</p>
            </div>
          ) : (
            filteredUsers.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors"
              >
                <Link to={`/profile/${profile.id}`}>
                  <Avatar className="h-12 w-12 ring-2 ring-coral/20">
                    <AvatarImage src={profile.avatar_url || undefined} />
                    <AvatarFallback className="bg-secondary">
                      <User className="h-6 w-6 text-muted-foreground" />
                    </AvatarFallback>
                  </Avatar>
                </Link>

                <div className="flex-1 min-w-0">
                  <Link
                    to={`/profile/${profile.id}`}
                    className="font-semibold hover:text-primary transition-colors"
                  >
                    {profile.username}
                  </Link>
                  {profile.full_name && (
                    <p className="text-sm text-muted-foreground truncate">
                      {profile.full_name}
                    </p>
                  )}
                </div>

                <Button
                  variant={profile.isFollowing ? 'outline' : 'coral'}
                  size="sm"
                  onClick={() => handleFollow(profile.id, profile.isFollowing)}
                  disabled={followLoading === profile.id}
                >
                  {followLoading === profile.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : profile.isFollowing ? (
                    'Following'
                  ) : (
                    'Follow'
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
