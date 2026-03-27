import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ArrowLeft } from 'lucide-react';

function NewsDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchPost() {
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .eq('slug', slug)
        .single();
      
      if (!error) setPost(data);
      setLoading(false);
    }
    fetchPost();
  }, [slug]);

  if (loading) return <div className="loading">Cargando...</div>;
  if (!post) return <div className="error">Noticia no encontrada. <Link to="/">Volver</Link></div>;

  return (
    <div className="news-detail-page" style={{ padding: '120px 48px', maxWidth: '800px', margin: '0 auto', fontFamily: 'var(--sans)' }}>
      <Link to="/" className="back-link" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '40px', fontSize: '12px', color: 'var(--green)', textTransform: 'uppercase', letterSpacing: '2px', textDecoration: 'none' }}>
        <ArrowLeft size={16} /> Volver al Inicio
      </Link>
      
      {post.cover && (
        <div className="news-detail-cover" style={{ width: '100%', height: '400px', marginBottom: '40px', overflow: 'hidden', border: '1px solid var(--border)', borderRadius: '4px' }}>
          <img src={post.cover} alt={post.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      )}
      
      <div className="news-meta" style={{ marginBottom: '20px', display: 'flex', gap: '20px', fontSize: '11px', color: 'var(--muted)', letterSpacing: '2px', textTransform: 'uppercase' }}>
        <span style={{ color: 'var(--green)', fontWeight: '700' }}>{post.category}</span>
        <span>{post.date}</span>
      </div>
      
      <h1 style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 'clamp(32px, 5vw, 48px)', marginBottom: '40px', lineHeight: '1.2', color: 'var(--text)' }}>
        {post.title}
      </h1>
      
      <div 
        className="news-content-rich" 
        style={{ fontSize: '18px', lineHeight: '1.8', color: 'rgba(240, 236, 224, 0.85)' }}
        dangerouslySetInnerHTML={{ __html: post.content || `<p>${post.excerpt}</p>` }}
      />
    </div>
  );
}

export default NewsDetail;
