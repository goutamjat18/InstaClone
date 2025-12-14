import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, Image, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

const postSchema = z.object({
  imageUrl: z.string().url('Please enter a valid image URL'),
  caption: z.string().max(2200, 'Caption must be less than 2200 characters').optional(),
});

type PostForm = z.infer<typeof postSchema>;

export default function CreatePost() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');

  const form = useForm<PostForm>({
    resolver: zodResolver(postSchema),
    defaultValues: { imageUrl: '', caption: '' },
  });

  const imageUrl = form.watch('imageUrl');

  const handleImageUrlChange = (url: string) => {
    form.setValue('imageUrl', url);
    if (url && z.string().url().safeParse(url).success) {
      setPreviewUrl(url);
    } else {
      setPreviewUrl('');
    }
  };

  const handleSubmit = async (data: PostForm) => {
    if (!user) {
      toast.error('Please login to create a post');
      return;
    }

    setIsLoading(true);

    const { error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        image_url: data.imageUrl,
        caption: data.caption || null,
      });

    setIsLoading(false);

    if (error) {
      toast.error('Failed to create post');
      console.error(error);
    } else {
      toast.success('Post created successfully!');
      navigate('/');
    }
  };

  return (
    <Layout>
      <div className="container max-w-lg mx-auto py-6 px-4">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <h1 className="text-2xl font-display font-bold">Create Post</h1>
        </div>

        <div className="bg-card rounded-2xl shadow-card p-6 animate-fade-in">
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Image Preview */}
            <div className="aspect-square rounded-xl bg-muted flex items-center justify-center overflow-hidden">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                  onError={() => setPreviewUrl('')}
                />
              ) : (
                <div className="text-center p-8">
                  <Image className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">
                    Enter an image URL to see preview
                  </p>
                </div>
              )}
            </div>

            {/* Image URL Input */}
            <div className="space-y-2">
              <Label htmlFor="imageUrl">Image URL</Label>
              <Input
                id="imageUrl"
                type="url"
                placeholder="https://example.com/image.jpg"
                value={imageUrl}
                onChange={(e) => handleImageUrlChange(e.target.value)}
              />
              {form.formState.errors.imageUrl && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.imageUrl.message}
                </p>
              )}
            </div>

            {/* Caption Input */}
            <div className="space-y-2">
              <Label htmlFor="caption">Caption</Label>
              <Textarea
                id="caption"
                placeholder="Write a caption..."
                className="min-h-[100px] resize-none"
                {...form.register('caption')}
              />
              {form.formState.errors.caption && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.caption.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="coral"
              className="w-full"
              disabled={isLoading || !previewUrl}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Posting...
                </>
              ) : (
                'Share Post'
              )}
            </Button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
