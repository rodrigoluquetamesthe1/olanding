import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { DEFAULTS } from './data';
import { Menu, X, ArrowRight, MessageSquare, Phone, Mail, Globe, Trash2, Plus, Save, Lock, Camera, Upload, Loader2 } from 'lucide-react';

function App({ adminDefault = false }) {
  const [data, setData] = useState(DEFAULTS);
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const [cmsOpen, setCmsOpen] = useState(adminDefault);
  const [cmsGate, setCmsGate] = useState(true);
  const [cmsPass, setCmsPass] = useState('');
  const [cmsError, setCmsError] = useState('');
  const [cmsActive, setCmsActive] = useState('Hero');
  const [tempData, setTempData] = useState(null);
  const [uploading, setUploading] = useState(false);

  const CMS_PASS = 'oholdings2025';

  // Fetch initial data from Supabase
  useEffect(() => {
    async function initFetch() {
      try {
        // 1. Fetch Landing Page Content
        const { data: contentData, error: contentError } = await supabase
          .from('content')
          .select('value')
          .eq('key', 'landing_page')
          .single();
        
        if (contentData && contentData.value) {
          setData(prev => ({ ...prev, ...contentData.value }));
        } else if (contentError && contentError.code === 'PGRST116') {
          // Record doesn't exist, initialize it with DEFAULTS
          const { blog: _, ...initialContent } = DEFAULTS;
          await supabase.from('content').insert({ key: 'landing_page', value: initialContent });
        }

        // 2. Fetch News
        const { data: newsData } = await supabase
          .from('news')
          .select('*')
          .order('created_at', { ascending: false });
        
        if (newsData && newsData.length > 0) {
          setNews(newsData);
        } else {
          setNews(DEFAULTS.blog); // Fallback to default blog posts if none in DB
        }
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    }
    initFetch();
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 60);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('visible');
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [data, news]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Use both e.key and e.code for better compatibility
      const isA = e.key.toLowerCase() === 'a' || e.code === 'KeyA';
      if (e.ctrlKey && e.shiftKey && isA) {
        e.preventDefault();
        console.log('Opening CMS...');
        setCmsOpen(true);
      }
      if (e.key === 'Escape') setCmsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown, true); // Use capture phase
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const handleCmsLogin = () => {
    if (cmsPass === CMS_PASS) {
      setCmsGate(false);
      setTempData({
        ...JSON.parse(JSON.stringify(data)),
        blog: JSON.parse(JSON.stringify(news))
      });
    } else {
      setCmsError('Contraseña incorrecta');
    }
  };

  const handleSave = async () => {
    if (!tempData) return;
    setLoading(true);
    
    try {
      const { blog, ...pageContent } = tempData;
      
      // 1. Update Landing Page
      const { error: pError } = await supabase
        .from('content')
        .upsert({ key: 'landing_page', value: pageContent }, { onConflict: 'key' });

      if (pError) throw pError;

      // 2. Sync News
      for (const post of blog) {
        const { id, created_at, link, ...postData } = post;
        
        // Generate a slug if missing (prevents not-null constraint errors)
        if (!postData.slug) {
          postData.slug = (postData.title || 'noticia').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.floor(Math.random() * 10000);
        }

        if (id && typeof id === 'number') {
          const { error: updateError } = await supabase.from('news').update(postData).eq('id', id);
          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase.from('news').insert(postData);
          if (insertError) throw insertError;
        }
      }

      // Refresh state locally to avoid extra roundtrip or handle failures
      setData(pageContent);
      const { data: refreshedNews } = await supabase
        .from('news')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (refreshedNews) setNews(refreshedNews);
      
      alert('¡Cambios guardados con éxito!');
      setCmsOpen(false);
    } catch (err) {
      console.error('Save error:', err);
      alert('Error al guardar: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event, callback) => {
    const file = event.target.files[0];
    if (!file) return;

    setUploading(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('images')
      .upload(filePath, file);

    if (uploadError) {
      alert('Error uploading file: ' + uploadError.message);
      setUploading(false);
      return;
    }

    const { data } = supabase.storage.from('images').getPublicUrl(filePath);
    callback(data.publicUrl);
    setUploading(false);
  };

  const updateTempData = (section, field, value, index = null) => {
    const newTemp = { ...tempData };
    if (index !== null) {
      newTemp[section][index][field] = value;
    } else if (section === 'root') {
      newTemp[field] = value;
    } else {
      newTemp[section][field] = value;
    }
    setTempData(newTemp);
  };

  const addRepeaterItem = (section, item) => {
    const newTemp = { ...tempData };
    newTemp[section].push({ ...item, id: null }); // null id marks it as new
    setTempData(newTemp);
  };

  const removeRepeaterItem = async (section, index, id) => {
    if (section === 'blog' && id) {
      if (!confirm('¿Seguro que quieres borrar esta noticia permanentemente?')) return;
      await supabase.from('news').delete().eq('id', id);
    }
    const newTemp = { ...tempData };
    newTemp[section].splice(index, 1);
    setTempData(newTemp);
  };

  if (loading && !cmsOpen) return <div className="loading" style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0f0d', color: '#f0ece4' }}>Cargando O Holdings...</div>;

  return (
    <div className="app-container">
      {/* NAVBAR */}
      <nav className={`navbar ${isScrolled ? 'scrolled' : ''}`}>
        <div className="navbar-logo"><em>O</em> Holdings</div>
        <a className="navbar-cta" href="#contacto">{data?.hero?.navCta}</a>
      </nav>

      {/* HERO */}
      <section className="hero" id="hero">
        <div className="green-dot" style={{ top: '200px', right: '18%' }}></div>
        <div className="hero-inner">
          <p className="hero-label">
            {data?.hero?.label}
            <div className="green-dot" style={{ top: '-4px', right: '-20px' }}></div>
          </p>
          <h1>
            <span className="line1">{data?.hero?.line1}</span>
            <span className="line2">{data?.hero?.line2}</span>
          </h1>
          <p className="hero-subtitle">{data?.hero?.subtitle}</p>
          <a className="cta-btn" href={data?.hero?.ctaLink}>{data?.hero?.ctaLabel}</a>
          <div className="scroll-indicator"></div>
        </div>
      </section>

      {/* SERVICIOS */}
      <section className="servicios reveal" id="servicios">
        <div className="green-dot" style={{ top: '60px', right: '30%', animationDelay: '-3s' }}></div>
        <div className="section-label">SERVICIOS</div>
        <div className="services-grid">
          {data?.services?.filter(s => s.visible).map((s, i) => (
            <div key={i} className={`service-card ${i === (data?.services?.filter(s => s.visible).length - 1) ? 'full-width' : ''}`}>
              <div className="service-num">{s.num}</div>
              <div className="service-title">{s.title}</div>
              <div className="service-desc">{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CLIENTES */}
      <section className="clientes reveal" id="clientes">
        <div className="green-dot" style={{ top: '40px', left: '50%', animationDelay: '-5s' }}></div>
        <div className="section-label">CLIENTES</div>
        <p className="clientes-subtitle">{data?.clientesSubtitle}</p>
        <div className="clients-strip">
          {data?.clients?.map((c, i) => (
            <div 
              key={i} 
              className="client-card" 
              style={{ cursor: c.url ? 'pointer' : 'default' }}
              onClick={() => c.url && window.open(c.url, '_blank')}
            >
              {c.logo ? <img src={c.logo} alt={c.name} /> : c.name}
            </div>
          ))}
        </div>
      </section>

      {/* IMAGEN DESTACADA */}
      <section className="imagen reveal" id="imagen">
        <div className="green-dot" style={{ top: '40px', left: '10%', animationDelay: '-2s' }}></div>
        <div className="imagen-box">
          {data?.imagen?.url ? <img src={data?.imagen?.url} alt={data?.imagen?.alt} /> : '[ IMAGEN DESTACADA ]'}
        </div>
        <p className="imagen-caption">{data?.imagen?.caption}</p>
      </section>

      {/* BLOG */}
      <section className="blog reveal" id="blog-section">
        <div className="green-dot" style={{ top: '50px', right: '20%', animationDelay: '-7s' }}></div>
        <div className="section-label">NOTICIAS & PERSPECTIVAS</div>
        <div className="blog-cards">
          {news?.filter(p => p.visible).map((p, i) => (
            <div key={i} className="blog-card">
              {p.cover ? (
                <div className="blog-cover"><img src={p.cover} alt={p.title} /></div>
              ) : i === 0 ? (
                <div className="blog-cover">IMAGEN DE PORTADA</div>
              ) : null}
              <div className="blog-meta">
                <span className="blog-cat">{p.category}</span>
                <span className="blog-date">{p.date}</span>
              </div>
              <div className="blog-title">{p.title}</div>
              <div className="blog-excerpt">{p.excerpt}</div>
              <Link className="blog-link" to={`/noticia/${p.slug}`}>Leer más →</Link>
            </div>
          ))}
        </div>
      </section>

      {/* NOSOTROS */}
      <section className="nosotros reveal" id="nosotros">
        <div className="green-dot" style={{ top: '50px', right: '25%', animationDelay: '-4s' }}></div>
        <div className="section-label">NOSOTROS</div>
        <div className="about-quote-mark">"</div>
        <p className="about-quote">{data?.about?.quote}</p>
        <div className="about-tag">{data?.about?.tag}</div>
        <p className="about-body">{data?.about?.body}</p>
      </section>

      {/* CONTACTO */}
      <section className="contacto reveal" id="contacto">
        <div className="green-dot" style={{ top: '60px', left: '15%', animationDelay: '-6s' }}></div>
        <div className="section-label">CONTACTO</div>
        <h2>{data?.contact?.heading}</h2>
        <form className="contact-form-grid" onSubmit={(e) => {
          e.preventDefault();
          const email = data?.contact?.email || 'sales@oholdings.xyz';
          const name = e.target.elements[0].value;
          const empresa = e.target.elements[1].value;
          const msg = e.target.elements[4].value;
          const subject = encodeURIComponent(`Proyecto - ${empresa}`);
          const body = encodeURIComponent(`Nombre: ${name}\nEmpresa: ${empresa}\n\n${msg}`);
          window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
        }}>
          <div className="form-group">
            <label>{data.contact.lblNombre}</label>
            <input type="text" placeholder={data.contact.phNombre} required />
          </div>
          <div className="form-group">
            <label>{data.contact.lblEmpresa}</label>
            <input type="text" placeholder={data.contact.phEmpresa} required />
          </div>
          <div className="form-group">
            <label>{data.contact.lblEmail}</label>
            <input type="email" placeholder={data.contact.phEmail} required />
          </div>
          <div className="form-group">
            <label>{data.contact.lblTelefono}</label>
            <input type="tel" placeholder={data.contact.phTelefono} />
          </div>
          <div className="form-group form-group-full">
            <label>{data.contact.lblMensaje}</label>
            <textarea rows="4" placeholder={data.contact.phMensaje} required></textarea>
          </div>
          <div className="form-group-full">
            <button type="submit" className="cta-btn">{data.contact.submitLabel}</button>
          </div>
        </form>
        <div className="contact-info">
          <span>{data.contact.email || data.footer.email}</span>
          <span>{data.footer.phone}</span>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-logo" onDoubleClick={() => setCmsOpen(true)} style={{ cursor: 'pointer' }}><em>O</em> Holdings</div>
        <div>{data.footer.copy}</div>
        <div className="footer-contact">
          <span>{data.footer.email}</span>
          <span>{data.footer.phone}</span>
        </div>
      </footer>

      {/* CMS OVERLAY */}
      {cmsOpen && (
        <>
          <div className="cms-backdrop open" onClick={() => !uploading && setCmsOpen(false)}></div>
          <div className="cms-overlay open">
            {cmsGate ? (
              <div className="cms-gate">
                <h3>O Holdings CMS</h3>
                <input 
                  type="password" 
                  placeholder="Contraseña" 
                  value={cmsPass}
                  onChange={(e) => setCmsPass(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCmsLogin()}
                />
                <button onClick={handleCmsLogin}>ENTRAR</button>
                <div className="error">{cmsError}</div>
              </div>
            ) : (
              <div id="cms-main" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div className="cms-header">
                  <h3>O Holdings CMS</h3>
                  {uploading && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', color: 'var(--green)' }}><Loader2 className="animate-spin" size={12} /> SUBIENDO...</div>}
                  <button className="cms-close" onClick={() => !uploading && setCmsOpen(false)}>✕</button>
                </div>
                <div className="cms-body">
                  <div className="cms-sidebar">
                    {['Hero', 'Servicios', 'Clientes', 'Imagen', 'Blog', 'Nosotros', 'Contacto', 'Footer'].map(s => (
                      <button 
                        key={s} 
                        className={cmsActive === s ? 'active' : ''}
                        onClick={() => setCmsActive(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="cms-content">
                    <h4>{cmsActive}</h4>
                    {cmsActive === 'Hero' && (
                      <>
                        <CmsField label="Label" value={tempData.hero.label} onChange={(v) => updateTempData('hero', 'label', v)} />
                        <CmsField label="Línea 1" value={tempData.hero.line1} onChange={(v) => updateTempData('hero', 'line1', v)} />
                        <CmsField label="Línea 2" value={tempData.hero.line2} onChange={(v) => updateTempData('hero', 'line2', v)} />
                        <CmsField label="Subtítulo" value={tempData.hero.subtitle} onChange={(v) => updateTempData('hero', 'subtitle', v)} />
                        <CmsField label="CTA Label" value={tempData.hero.ctaLabel} onChange={(v) => updateTempData('hero', 'ctaLabel', v)} />
                        <CmsField label="Navbar CTA" value={tempData.hero.navCta} onChange={(v) => updateTempData('hero', 'navCta', v)} />
                      </>
                    )}
                    {cmsActive === 'Servicios' && tempData.services.map((s, i) => (
                      <div key={i} className="cms-repeater-item">
                        <div className="cms-toggle">
                          <input type="checkbox" checked={s.visible} onChange={(e) => updateTempData('services', 'visible', e.target.checked, i)} />
                          <span>Visible</span>
                        </div>
                        <CmsField label="Número" value={s.num} onChange={(v) => updateTempData('services', 'num', v, i)} />
                        <CmsField label="Título" value={s.title} onChange={(v) => updateTempData('services', 'title', v, i)} />
                        <CmsField label="Descripción" type="textarea" value={s.desc} onChange={(v) => updateTempData('services', 'desc', v, i)} />
                      </div>
                    ))}
                    {cmsActive === 'Clientes' && (
                      <>
                        <CmsField label="Subtítulo sección" value={tempData.clientesSubtitle} onChange={(v) => updateTempData('root', 'clientesSubtitle', v)} />
                        {tempData.clients.map((c, i) => (
                          <div key={i} className="cms-repeater-item">
                            <button className="cms-repeater-remove" onClick={() => removeRepeaterItem('clients', i)}>✕</button>
                            <CmsField label="Nombre" value={c.name} onChange={(v) => updateTempData('clients', 'name', v, i)} />
                            <CmsField 
                              label="Logo" 
                              value={c.logo} 
                              onChange={(v) => updateTempData('clients', 'logo', v, i)} 
                              onUpload={(v) => updateTempData('clients', 'logo', v, i)}
                              handleFileUpload={handleFileUpload} 
                            />
                            <CmsField label="Website URL" value={c.url} onChange={(v) => updateTempData('clients', 'url', v, i)} />
                          </div>
                        ))}
                        <button className="cms-add-btn" onClick={() => addRepeaterItem('clients', { name: 'Nuevo Cliente', logo: '', url: '' })}>+ Agregar Cliente</button>
                      </>
                    )}
                    {cmsActive === 'Imagen' && (
                      <>
                        <CmsField 
                          label="Featured Image" 
                          value={tempData.imagen.url} 
                          onChange={(v) => updateTempData('imagen', 'url', v)} 
                          onUpload={(v) => updateTempData('imagen', 'url', v)}
                          handleFileUpload={handleFileUpload} 
                        />
                        <CmsField label="Alt Text" value={tempData.imagen.alt} onChange={(v) => updateTempData('imagen', 'alt', v)} />
                        <CmsField label="Caption" value={tempData.imagen.caption} onChange={(v) => updateTempData('imagen', 'caption', v)} />
                      </>
                    )}
                    {cmsActive === 'Blog' && (
                      <>
                        {tempData.blog.map((p, i) => (
                          <div key={i} className="cms-repeater-item">
                            <button className="cms-repeater-remove" onClick={() => removeRepeaterItem('blog', i, p.id)}>✕</button>
                            <div className="cms-toggle">
                              <input type="checkbox" checked={p.visible} onChange={(e) => updateTempData('blog', 'visible', e.target.checked, i)} />
                              <span>Visible</span>
                            </div>
                            <CmsField 
                              label="Cover Image" 
                              value={p.cover} 
                              onChange={(v) => updateTempData('blog', 'cover', v, i)} 
                              onUpload={(v) => updateTempData('blog', 'cover', v, i)}
                              handleFileUpload={handleFileUpload} 
                            />
                            <CmsField label="Slug (URL)" value={p.slug || ''} onChange={(v) => updateTempData('blog', 'slug', v, i)} />
                            <CmsField label="Categoría" value={p.category} onChange={(v) => updateTempData('blog', 'category', v, i)} />
                            <CmsField label="Fecha" value={p.date} onChange={(v) => updateTempData('blog', 'date', v, i)} />
                            <CmsField label="Título" value={p.title} onChange={(v) => updateTempData('blog', 'title', v, i)} />
                            <CmsField label="Extracto" type="textarea" value={p.excerpt} onChange={(v) => updateTempData('blog', 'excerpt', v, i)} />
                            <CmsField label="Contenido completo" type="textarea" value={p.content || ''} onChange={(v) => updateTempData('blog', 'content', v, i)} />
                          </div>
                        ))}
                        <button className="cms-add-btn" onClick={() => addRepeaterItem('blog', { cover: '', category: 'TECNOLOGÍA', date: 'Marzo 2025', title: 'Nuevo Artículo', slug: 'nueva-noticia-' + Date.now(), excerpt: '', content: '', visible: true })}>+ Agregar Post</button>
                      </>
                    )}
                    {cmsActive === 'Nosotros' && (
                      <>
                        <CmsField label="Cita" type="textarea" value={tempData.about.quote} onChange={(v) => updateTempData('about', 'quote', v)} />
                        <CmsField label="Tag" value={tempData.about.tag} onChange={(v) => updateTempData('about', 'tag', v)} />
                        <CmsField label="Cuerpo" type="textarea" value={tempData.about.body} onChange={(v) => updateTempData('about', 'body', v)} />
                      </>
                    )}
                    {cmsActive === 'Contacto' && (
                      <>
                        <CmsField label="Heading" value={tempData.contact.heading} onChange={(v) => updateTempData('contact', 'heading', v)} />
                        <CmsField label="Label Nombre" value={tempData.contact.lblNombre} onChange={(v) => updateTempData('contact', 'lblNombre', v)} />
                        <CmsField label="Placeholder Nombre" value={tempData.contact.phNombre} onChange={(v) => updateTempData('contact', 'phNombre', v)} />
                        <CmsField label="Label Empresa" value={tempData.contact.lblEmpresa} onChange={(v) => updateTempData('contact', 'lblEmpresa', v)} />
                        <CmsField label="Placeholder Empresa" value={tempData.contact.phEmpresa} onChange={(v) => updateTempData('contact', 'phEmpresa', v)} />
                        <CmsField label="Label Email" value={tempData.contact.lblEmail} onChange={(v) => updateTempData('contact', 'lblEmail', v)} />
                        <CmsField label="Placeholder Email" value={tempData.contact.phEmail} onChange={(v) => updateTempData('contact', 'phEmail', v)} />
                        <CmsField label="Submit Label" value={tempData.contact.submitLabel} onChange={(v) => updateTempData('contact', 'submitLabel', v)} />
                        <CmsField label="Email Destino" value={tempData.contact.email} onChange={(v) => updateTempData('contact', 'email', v)} />
                      </>
                    )}
                    {cmsActive === 'Footer' && (
                      <>
                        <CmsField label="Copyright" value={tempData.footer.copy} onChange={(v) => updateTempData('footer', 'copy', v)} />
                        <CmsField label="Email" value={tempData.footer.email} onChange={(v) => updateTempData('footer', 'email', v)} />
                        <CmsField label="Teléfono" value={tempData.footer.phone} onChange={(v) => updateTempData('footer', 'phone', v)} />
                      </>
                    )}
                  </div>
                </div>
                <button className="cms-save" onClick={handleSave} disabled={loading}>{loading ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}</button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function CmsField({ label, value, onChange, onUpload, handleFileUpload, type = 'input' }) {
  const isImageField = label.toLowerCase().includes('image') || label.toLowerCase().includes('logo') || label.toLowerCase().includes('cover');
  
  return (
    <div className="cms-field">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <label>{label}</label>
        {isImageField && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: 'var(--green)', fontSize: '9px', fontWeight: '700' }}>
            <Upload size={10} /> SUBIR IMAGEN
            <input type="file" style={{ display: 'none' }} accept="image/*" onChange={(e) => handleFileUpload(e, onUpload)} />
          </label>
        )}
      </div>
      {type === 'textarea' ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} style={{ minHeight: label.toLowerCase().includes('contenido') ? '200px' : '60px' }} />
      ) : (
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {isImageField && value && (
        <img className="preview-thumb" src={value} alt="preview" style={{ width: '60px', height: '40px', objectFit: 'cover', marginTop: '6px', border: '1px solid var(--border)' }} />
      )}
    </div>
  );
}

export default App;
