import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, cloudReady } from './supabase';
import { Heart, Gift, ImagePlus, Music2, LockKeyhole, Upload, ChevronLeft, ChevronRight, X, Sparkles, LogOut, Settings, Mail, Volume2, VolumeX } from 'lucide-react';

const emptyContent = {
  greetingTitle: '', greetingBody: '',
  boxes: Array.from({ length: 5 }, (_, i) => ({ title: '', message: '' })),
  photos: [], photoCaptions: [],
  secretTitle: '', secretMessage: '', finalTitle: '', finalMessage: '',
  musicUrl: '', musicName: ''
};

const stages = ['البداية', 'المعايدة', 'الهدايا', 'الصور', 'الرسالة الأخيرة'];
const safeParse = (v) => { try { return v ? JSON.parse(v) : emptyContent; } catch { return emptyContent; } };

function App() {
  const [content, setContent] = useState(emptyContent);
  const [loaded, setLoaded] = useState(false);
  const [stage, setStage] = useState(0);
  const [opened, setOpened] = useState([]);
  const [activeBox, setActiveBox] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const audioRef = useRef(null);
  const fileRef = useRef(null);
  const musicRef = useRef(null);

  useEffect(() => {
    const local = localStorage.getItem('koky-content');
    if (local) setContent(safeParse(local));
    if (cloudReady) {
      supabase.from('birthday_content').select('content').eq('id', 1).maybeSingle()
        .then(({ data }) => { if (data?.content) { setContent(data.content); localStorage.setItem('koky-content', JSON.stringify(data.content)); } })
        .finally(() => setLoaded(true));
      supabase.auth.getSession().then(({ data }) => setSession(data.session));
      const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
      return () => listener.subscription.unsubscribe();
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (content.musicUrl && audioRef.current) {
      audioRef.current.src = content.musicUrl;
      if (musicOn) audioRef.current.play().catch(() => setMusicOn(false));
    } else if (audioRef.current) audioRef.current.pause();
  }, [content.musicUrl, musicOn]);

  const saveContent = async (next) => {
    setContent(next);
    localStorage.setItem('koky-content', JSON.stringify(next));
    if (cloudReady && session) {
      const { error } = await supabase.from('birthday_content').upsert({ id: 1, content: next });
      if (error) setNotice('تعذر الحفظ السحابي: ' + error.message);
      else setNotice('انحفظت التعديلات بالسحابة ❤️');
    } else {
      setNotice(cloudReady ? 'انحفظت على هذا الجهاز. سجّل دخول لوحة التحكم للحفظ السحابي.' : 'انحفظت التعديلات على هذا الجهاز. فعّل إعداد السحابة حتى تظهر لكل الزوار.');
    }
  };

  const update = (key, value) => saveContent({ ...content, [key]: value });
  const updateBox = (index, key, value) => {
    const boxes = [...content.boxes]; boxes[index] = { ...boxes[index], [key]: value }; update('boxes', boxes);
  };

  const uploadAsset = async (file, type) => {
    if (!file) return null;
    if (!cloudReady || !session) {
      const localUrl = URL.createObjectURL(file);
      setNotice('اربط السحابة وسجّل الدخول حتى ترفع ملفات دائمة يقدر كل شخص يشوفها.');
      return localUrl;
    }
    const ext = file.name.split('.').pop();
    const path = `${type}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('birthday-assets').upload(path, file, { upsert: true });
    if (error) { setNotice('فشل رفع الملف: ' + error.message); return null; }
    const { data } = supabase.storage.from('birthday-assets').getPublicUrl(path);
    return data.publicUrl;
  };

  const addPhotos = async (list) => {
    const photos = [...content.photos];
    for (const file of Array.from(list || [])) {
      const url = await uploadAsset(file, 'photos');
      if (url) photos.push(url);
    }
    update('photos', photos);
  };

  const addMusic = async (file) => {
    if (!file) return;
    const url = await uploadAsset(file, 'music');
    if (url) saveContent({ ...content, musicUrl: url, musicName: file.name });
  };

  const login = async (e) => {
    e.preventDefault();
    if (!cloudReady) { setNotice('إعداد السحابة غير مكتمل. راجع ملف README.'); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    setNotice(error ? 'تعذر تسجيل الدخول: ' + error.message : 'تم تسجيل الدخول');
  };

  const logout = async () => { await supabase.auth.signOut(); setSession(null); };

  const nextStage = () => setStage(s => Math.min(4, s + 1));
  const prevStage = () => setStage(s => Math.max(0, s - 1));
  const toggleBox = (i) => {
    setActiveBox(i);
    setOpened(prev => prev.includes(i) ? prev : [...prev, i]);
  };

  return <div className="app">
    <div className="ambient ambient-a"/><div className="ambient ambient-b"/>
    <header className="topbar">
      <div className="brand"><span className="brand-mark"><Heart size={17} fill="currentColor"/></span><span>To My KOKY</span></div>
      <div className="top-actions">
        {content.musicUrl && <button className="icon-btn" onClick={() => setMusicOn(v => !v)} aria-label="الموسيقى">{musicOn ? <Volume2/> : <VolumeX/>}</button>}
        <button className="icon-btn" onClick={() => setAdminOpen(true)} aria-label="لوحة التحكم"><Settings size={18}/></button>
      </div>
    </header>
    <audio ref={audioRef} loop />
    <main>
      <nav className="progress" aria-label="مراحل الموقع">
        {stages.map((s, i) => <button key={s} className={`progress-step ${i === stage ? 'current' : ''} ${i < stage ? 'done' : ''}`} onClick={() => i <= stage ? setStage(i) : null} disabled={i > stage}>
          <span className="step-dot">{i < stage ? '♥' : i + 1}</span><span>{s}</span>
        </button>)}
      </nav>

      {stage === 0 && <section className="hero panel">
        <div className="sparkle s1">✦</div><div className="sparkle s2">♡</div><div className="sparkle s3">✧</div>
        <div className="hero-orbit"><div className="hero-heart"><Heart size={55} fill="currentColor" strokeWidth={1}/></div></div>
        <p className="eyebrow">A SPECIAL SURPRISE</p>
        <h1>To My <em>KOKY</em></h1>
        <div className="gold-line"><span/></div>
        <p className="hero-copy">{content.greetingTitle || '♡'}</p>
        <button className="primary-btn" onClick={() => { setStage(1); if (content.musicUrl) setMusicOn(true); }}>
          ابدئي المفاجأة <Sparkles size={17}/>
        </button>
        <div className="hero-foot">صُنعت بكل حب <Heart size={13} fill="currentColor"/></div>
      </section>}

      {stage === 1 && <section className="message-stage panel">
        <div className="section-icon"><Mail size={25}/></div>
        <p className="eyebrow">A LITTLE NOTE</p>
        <h2>{content.greetingTitle || ' '}</h2>
        <div className="message-paper">{content.greetingBody || <span className="empty-hint"> </span>}</div>
        <div className="actions"><button className="ghost-btn" onClick={prevStage}>رجوع</button><button className="primary-btn" onClick={nextStage}>التالي <ChevronLeft size={17}/></button></div>
      </section>}

      {stage === 2 && <section className="gifts-stage">
        <div className="section-heading"><span className="eyebrow">FIVE LITTLE SURPRISES</span><h2>♡</h2></div>
        <div className="gift-grid">{content.boxes.map((box, i) => <button className={`gift-card ${opened.includes(i) ? 'opened' : ''}`} key={i} onClick={() => toggleBox(i)}>
          <div className="gift-art"><div className="gift-lid"/><div className="gift-body"><span className="gift-ribbon-v"/><span className="gift-ribbon-h"/><span className="gift-bow">♡</span></div></div>
          <span className="gift-label">{box.title || '♡'}</span><span className="gift-hint">{opened.includes(i) ? 'تم الفتح' : 'افتحي الهدية'}</span>
        </button>)}</div>
        <div className="actions centered"><button className="ghost-btn" onClick={prevStage}>رجوع</button><button className="primary-btn" onClick={nextStage}>التالي <ChevronLeft size={17}/></button></div>
        {activeBox !== null && <div className="modal-backdrop" onClick={() => setActiveBox(null)}><div className="modal-card gift-modal" onClick={e => e.stopPropagation()}>
          <button className="close-btn" onClick={() => setActiveBox(null)}><X/></button><div className="modal-heart"><Gift size={31}/></div>
          <h3>{content.boxes[activeBox]?.title || ' '}</h3><p>{content.boxes[activeBox]?.message || ' '}</p>
          <button className="primary-btn" onClick={() => setActiveBox(null)}>إغلاق</button>
        </div></div>}
      </section>}

      {stage === 3 && <section className="gallery-stage panel">
        <div className="section-icon"><ImagePlus size={25}/></div><p className="eyebrow">OUR MOMENTS</p><h2>♡</h2>
        {content.photos.length ? <div className="photo-grid">{content.photos.map((src, i) => <button className="photo-tile" key={src + i} onClick={() => setPhotoIndex(i)}><img src={src} alt=""/><span>{content.photoCaptions[i] || ''}</span></button>)}</div> : <div className="empty-gallery"><ImagePlus size={34}/><span> </span></div>}
        <div className="actions"><button className="ghost-btn" onClick={prevStage}>رجوع</button><button className="primary-btn" onClick={nextStage}>التالي <ChevronLeft size={17}/></button></div>
      </section>}

      {stage === 4 && <section className="final-stage panel">
        <div className="final-glow"><Heart size={48} fill="currentColor"/></div>
        <p className="eyebrow">ONE LAST THING</p><h2>{content.finalTitle || '♡'}</h2>
        <div className="message-paper final-paper">{content.finalMessage || ' '}</div>
        {content.secretMessage && <div className="secret-note"><h3>{content.secretTitle}</h3><p>{content.secretMessage}</p></div>}
        <button className="ghost-btn" onClick={prevStage}>رجوع</button>
      </section>}
    </main>

    {photoIndex !== null && <div className="modal-backdrop" onClick={() => setPhotoIndex(null)}><div className="photo-viewer" onClick={e => e.stopPropagation()}>
      <button className="close-btn" onClick={() => setPhotoIndex(null)}><X/></button>
      <button className="viewer-arrow left" onClick={() => setPhotoIndex((photoIndex + content.photos.length - 1) % content.photos.length)}><ChevronLeft/></button>
      <img src={content.photos[photoIndex]} alt=""/><p>{content.photoCaptions[photoIndex] || ''}</p>
      <button className="viewer-arrow right" onClick={() => setPhotoIndex((photoIndex + 1) % content.photos.length)}><ChevronRight/></button>
    </div></div>}

    <footer className="footer"><span>Made with</span><Heart size={12} fill="currentColor"/><span>for KOKY</span></footer>

    {adminOpen && <div className="admin-backdrop" onClick={() => setAdminOpen(false)}><aside className="admin-panel" onClick={e => e.stopPropagation()}>
      <div className="admin-head"><div><span className="eyebrow">PRIVATE SPACE</span><h2>لوحة التحكم</h2></div><button className="close-btn" onClick={() => setAdminOpen(false)}><X/></button></div>
      {!session ? <form className="login-form" onSubmit={login}>
        <div className="lock-icon"><LockKeyhole/></div><p>تسجيل دخول صاحب الموقع</p>
        <label>البريد الإلكتروني<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="البريد المستخدم في Supabase"/></label>
        <label>كلمة المرور<input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="كلمة المرور"/></label>
        <button className="primary-btn full" disabled={busy}>{busy ? 'جارٍ الدخول...' : 'دخول'}</button>
        {!cloudReady && <small>يلزم إعداد Supabase أولاً. راجع ملف README المرفق.</small>}
      </form> : <div className="editor">
        <div className="editor-status"><span className="status-dot"/> متصل كمسؤول <button onClick={logout}><LogOut size={14}/> خروج</button></div>
        <div className="editor-section"><h3>المعايدة الرئيسية</h3>
          <label>عنوان المعايدة<input value={content.greetingTitle} onChange={e => update('greetingTitle', e.target.value)} /></label>
          <label>نص المعايدة<textarea rows="4" value={content.greetingBody} onChange={e => update('greetingBody', e.target.value)}/></label>
        </div>
        <div className="editor-section"><h3>بوكسات الهدايا الخمسة</h3>
          {content.boxes.map((b, i) => <div className="box-editor" key={i}><h4>البوكس {i + 1}</h4>
            <label>العنوان<input value={b.title} onChange={e => updateBox(i, 'title', e.target.value)}/></label>
            <label>الرسالة<textarea rows="3" value={b.message} onChange={e => updateBox(i, 'message', e.target.value)}/></label>
          </div>)}
        </div>
        <div className="editor-section"><h3>ألبوم الصور</h3>
          <label className="upload-btn"><Upload size={17}/> إضافة صور<input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={e => addPhotos(e.target.files)}/></label>
          <div className="admin-photo-grid">{content.photos.map((src, i) => <div key={src + i}><img src={src} alt=""/><button onClick={() => update('photos', content.photos.filter((_, j) => j !== i))}><X size={13}/></button><input placeholder="تعليق على الصورة" value={content.photoCaptions[i] || ''} onChange={e => { const a = [...content.photoCaptions]; a[i] = e.target.value; update('photoCaptions', a); }}/></div>)}</div>
        </div>
        <div className="editor-section"><h3>الموسيقى</h3>
          <label className="upload-btn"><Music2 size={17}/> رفع ملف موسيقى MP3<input ref={musicRef} type="file" accept="audio/*" hidden onChange={e => addMusic(e.target.files?.[0])}/></label>
          {content.musicName && <div className="file-row">{content.musicName}<button onClick={() => saveContent({...content, musicUrl:'', musicName:''})}>إزالة</button></div>}
        </div>
        <div className="editor-section"><h3>الرسالة السرية</h3>
          <label>العنوان<input value={content.secretTitle} onChange={e => update('secretTitle', e.target.value)}/></label>
          <label>الرسالة<textarea rows="3" value={content.secretMessage} onChange={e => update('secretMessage', e.target.value)}/></label>
        </div>
        <div className="editor-section"><h3>المفاجأة الأخيرة</h3>
          <label>العنوان<input value={content.finalTitle} onChange={e => update('finalTitle', e.target.value)}/></label>
          <label>الرسالة<textarea rows="4" value={content.finalMessage} onChange={e => update('finalMessage', e.target.value)}/></label>
        </div>
        <p className="notice">{notice}</p>
        <button className="primary-btn full" onClick={() => saveContent(content)}>حفظ كل التعديلات</button>
      </div>}
    </aside></div>}
  </div>;
}

export default App;
