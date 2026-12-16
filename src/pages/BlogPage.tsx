import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { BlogPost } from '../types/api';
import { SafeImage } from '../components/SafeImage';

export function BlogPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (slug) {
      apiRequest<{ post: BlogPost }>(`/blog/${slug}`)
        .then((res) => setActivePost(res.post))
        .catch(() => setActivePost(null))
        .finally(() => setLoading(false));
    } else {
      setActivePost(null);
      apiRequest<{ posts: BlogPost[] }>('/blog')
        .then((res) => setPosts(res.posts))
        .finally(() => setLoading(false));
    }
  }, [slug]);

  if (loading) {
    return <div className="max-w-[1100px] mx-auto px-4 py-12 text-sm text-on-surface-variant">Loading Wool Journal...</div>;
  }

  if (slug && activePost) {
    return (
      <article className="max-w-[820px] mx-auto w-full px-4 sm:px-8 py-10 flex flex-col gap-6">
        <Link to="/blog" className="text-xs font-semibold text-primary hover:underline">
          ← Back to Wool Journal
        </Link>
        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <span>{activePost.category}</span>
          <span>·</span>
          <span>{activePost.readMinutes} min read</span>
          <span>·</span>
          <span>{new Date(activePost.publishedAt).toLocaleDateString('en-IN')}</span>
        </div>
        <h1 className="font-display text-[32px] sm:text-[42px] leading-tight font-semibold text-on-surface">
          {activePost.title}
        </h1>
        <p className="text-sm font-medium text-on-surface-variant">By {activePost.authorName}</p>
        <div className="aspect-[16/9] rounded-md overflow-hidden border border-outline-variant">
          <SafeImage src={activePost.coverImage} alt={activePost.title} className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col gap-4 text-base text-on-surface leading-relaxed whitespace-pre-line">
          {activePost.body}
        </div>
      </article>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <div className="border-b border-outline-variant pb-5">
        <h1 className="font-display text-[34px] font-semibold text-on-surface">The Wool Journal</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Seasonal wool care rituals, Himalayan artisan stories, and cold-weather layering guides.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {posts.map((p) => (
          <Link
            key={p.id}
            to={`/blog/${p.slug}`}
            className="group bg-surface-warm rounded-md overflow-hidden border border-outline-variant hover:border-primary transition-colors flex flex-col"
          >
            <div className="aspect-[16/9] overflow-hidden bg-surface-container">
              <SafeImage src={p.coverImage} alt={p.title} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" />
            </div>
            <div className="p-6 flex flex-col gap-2">
              <div className="text-xs text-on-surface-variant flex items-center gap-2">
                <span className="font-semibold text-primary">{p.category}</span>
                <span>·</span>
                <span>{p.readMinutes} min read</span>
              </div>
              <h2 className="font-headline text-xl font-semibold text-on-surface group-hover:text-primary">{p.title}</h2>
              <p className="text-sm text-on-surface-variant">{p.excerpt}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
