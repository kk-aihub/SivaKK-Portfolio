import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { EASE, SectionHeading } from '../components/fx';
import { useReducedMotionPref } from '../hooks/useMedia';
import { useScrollLock } from '../hooks/smoothScroll';
import { BOOK_PATH, FRONT, SUBTITLE, TITLE } from './data';
import './book.css';

export function BookCover({ className = '' }: { className?: string }) {
  return <div className={`bk-cover ${className}`}><img src={FRONT} alt={TITLE + ' — book cover by Siva K K'} width="720" height="1080" /><span aria-hidden className="bk-cover-spine" /></div>;
}

export function BookFeature() {
  return <section id="books" className="bk-feature relative py-12 sm:py-20" aria-labelledby="bk-feature-title">
    <SectionHeading kicker="A new chapter" title="Books" />
    <motion.div className="bk-feature-card" initial={{ opacity:0, y:24 }} whileInView={{ opacity:1,y:0 }} viewport={{once:true}} transition={{duration:0.9,ease:EASE}}>
      <div className="bk-feature-art"><BookCover /></div>
      <div className="bk-feature-copy">
        <span className="bk-kicker">BOOK 01 · FIRST EDITION</span>
        <h2 id="bk-feature-title" className="bk-title">THE PURPOSE OF <span lang="ta">வாழ்க்கை</span></h2>
        <p className="bk-subtitle">{SUBTITLE}</p>
        <p>A reflection on life, clarity, identity and purpose. Twelve chapters to question what we take for granted, understand ourselves and live more deliberately.</p>
        <div className="bk-meta"><span>12 chapters</span><span>115 pages</span><span>By Siva K K</span></div>
        <a className="bk-button bk-primary" href={BOOK_PATH}>Discover the book <span aria-hidden>↗</span></a>
      </div>
    </motion.div>
  </section>;
}

export function BookAnnouncement({ available }: { available: boolean }) {
  const [show, setShow] = useState(false);
  const [unwrapped, setUnwrapped] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const displayed = useRef(false);
  const reduced = useReducedMotionPref();
  useScrollLock(show);
  useEffect(() => {
    if (!available || displayed.current) return;
    try { if (sessionStorage.getItem('kk-book-announcement-v1')) return; } catch { /* no storage */ }
    const t = window.setTimeout(() => {
      // Avoid interrupting people who already scrolled past the hero.
      if (window.scrollY > window.innerHeight * 0.8) return;
      displayed.current = true;
      try { sessionStorage.setItem('kk-book-announcement-v1','1'); } catch { /* no storage */ }
      setShow(true);
    }, 2300);
    return () => window.clearTimeout(t);
  }, [available]);
  useEffect(() => {
    if (!available) setShow(false);
  }, [available]);
  useEffect(() => {
    if (show && dialog.current && !dialog.current.open) dialog.current.showModal();
    else if (!show && dialog.current?.open) dialog.current.close();
  }, [show]);
  return <dialog ref={dialog} className="bk-announcement" aria-labelledby="bk-ann-title" onCancel={(e) => {e.preventDefault();setShow(false);}} onClick={(e) => {if(e.target===dialog.current) setShow(false);}}>
    {show && <motion.div className="bk-ann-panel" initial={reduced?false:{opacity:0,scale:0.94,y:18,filter:'blur(8px)'}} animate={{opacity:1,scale:1,y:0,filter:'blur(0px)'}} transition={{duration:0.65,ease:EASE}}>
      <button autoFocus className="bk-icon bk-ann-close" aria-label="Close book announcement" onClick={()=>setShow(false)}>×</button>
      <div className="bk-ann-reveal">
        <motion.div className="bk-ann-book" initial={{opacity:0,y:28,scale:.85}} animate={unwrapped?{opacity:1,y:0,scale:1}:{opacity:0,y:28,scale:.85}} transition={{duration:reduced?0:0.85,ease:EASE}}><BookCover/></motion.div>
        <motion.div aria-hidden className="bk-gift" animate={unwrapped?{opacity:0,y:52,scale:.8}:{opacity:1,y:0,scale:1}} transition={{duration:reduced?0:.65,ease:EASE,delay:reduced?0:.2}}>
          <motion.div className="bk-gift-lid" animate={unwrapped?{y:-70,rotate:-16}:{y:0,rotate:0}} transition={{duration:reduced?0:.65,ease:EASE}}><i/><b/></motion.div>
          <div className="bk-gift-box"><i/></div>
        </motion.div>
      </div>
      <div className="bk-ann-copy">
        <span className="bk-kicker">A gift from the author</span>
        <h2 id="bk-ann-title" className="bk-title">THE PURPOSE OF <span lang="ta">வாழ்க்கை</span></h2>
        <p className="bk-subtitle">{SUBTITLE}</p>
        <p>My first book. A new chapter in my journey — and an invitation to reflect on yours.</p>
        {unwrapped ? <a className="bk-button bk-primary" href={BOOK_PATH}>Read my book <span aria-hidden>↗</span></a> : <button className="bk-button bk-primary" onClick={()=>setUnwrapped(true)}>Unwrap my book</button>}
        <button className="bk-button bk-quiet" onClick={()=>setShow(false)}>Explore Portfolio</button>
      </div>
    </motion.div>}
  </dialog>;
}
