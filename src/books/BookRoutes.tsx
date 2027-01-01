import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BookCover } from './BookFeature';
import { BACK, BOOK_PATH, chapters, demoPages, FRONT, READ_PATH, SUBTITLE, TITLE } from './data';
import { change, loadReader, request, saveProgress, type BookPage, type ReaderState, type Review } from './client';
import { useMedia, useReducedMotionPref } from '../hooks/useMedia';
import { EASE } from '../components/fx';

function RouteHeader({ reader=false }: { reader?: boolean }) {
  return <header className="bk-route-header"><a href={reader?BOOK_PATH:'/'} className="bk-back">← {reader?'Book details':'Portfolio'}</a><a href="/books" className="bk-route-brand">S<span>IVA KK</span> <span className="bk-brand-divider">/</span> BOOKS</a>{reader?<span/>:<a href={READ_PATH} className="bk-header-read">Reading room ↗</a>}</header>;
}
function ErrorBox({message,onRetry}: {message:string;onRetry?:()=>void}) {
  return <div className="bk-error" role="alert">{message}{onRetry&&<button className="bk-button bk-quiet" onClick={onRetry}>Try again</button>}</div>;
}
function ShareGate({state,onChange}: {state:ReaderState;onChange:(s:ReaderState)=>void}) {
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const link=location.origin+BOOK_PATH+(state.mode==='live'?'?ref='+encodeURIComponent(state.id):'');
  const message='We all live. But how many of us truly understand life?\n\n📖 *'+TITLE+'*\nBy Siva K K\n\n12 chapters. 115 pages. A different perspective on happiness, ambition, relationships, time and life itself.\n\n*'+SUBTITLE+'*\n\nRead the book for free:\n'+link;
  const share=async()=>{
    setError('');setNotice('');
    try {
      if(navigator.share){await navigator.share({title:TITLE,text:message.replace(/\*/g,'')});}
      else if(navigator.clipboard){await navigator.clipboard.writeText(message);setNotice('Invitation copied. Share it with someone, then confirm.');}
      else {setNotice('Copy the link below and share it manually.');}
      setReady(true);
    }catch(e){if((e as Error).name!=='AbortError')setError('Sharing is unavailable. Copy the link below.');}
  };
const confirm = async () => {
  if (!ready || busy || state.unlocked) return;
  setBusy(true);
  setError('');

  try {
    let n = state;

    while (n.shares < 3) {
      n = await change(n, 'confirm');
      onChange(n);
    }

    setReady(false);
    setNotice('');
  } catch (e) {
    setError((e as Error).message);
  } finally {
    setBusy(false);
  }
};
  return <section className="bk-gate" aria-labelledby="bk-gate-title">
    <div className="bk-kicker">A gift worth sharing</div>
    <h2 id="bk-gate-title">Unlock your free copy.</h2>
    <p>Share the book link with three people, then confirm all three shares at once. No account or payment needed. An anonymous browser session remembers your access and reading activity; referral visits and approximate reading time help the author understand readership.</p>
    <div className="bk-share-steps" aria-label={state.shares+' out of 3 self-confirmed shares'}>{[1,2,3].map(n=><div key={n} className={state.shares>=n?'done':''}><span>{state.shares>=n?'✓':n}</span><small>Share {n}</small></div>)}</div>
    <p className="bk-small">{state.shares} of 3 confirmed by you. We cannot see or verify private messages or recipients.</p>
    <a className="bk-button bk-whatsapp" href={'https://wa.me/?text='+encodeURIComponent(message)} target="_blank" rel="noopener noreferrer" onClick={()=>{setReady(true);setNotice('After sending the message, return here to confirm.');}}>Share on WhatsApp ↗</a>
    <button className="bk-button bk-quiet" onClick={share}>Share or copy link</button>
    <input className="bk-input bk-share-link" readOnly value={link} aria-label="Book share link" onFocus={e=>e.target.select()} onCopy={()=>setReady(true)}/>
    {notice&&<p role="status" className="bk-small">{notice}</p>}
    <button className="bk-button bk-primary" disabled={!ready||busy} onClick={confirm}>{busy?'Saving…':'I shared with 3 people -Unlock book'}</button>
    {error&&<ErrorBox message={error}/>}
  </section>;
}
function ReaderAccess({state,onChange}: {state:ReaderState;onChange:(s:ReaderState)=>void}) {
  const [code,setCode]=useState(''),[input,setInput]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
  if(state.mode!=='live')return null;
  const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');setStatus('');try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  return <details className="bk-gate">
    <summary className="bk-text-link">{state.unlocked?'Save access or sign in on another device':'Already unlocked? Sign in with your reading key'}</summary>
    <p className="bk-small">Your reading position and unlocked access are saved automatically on this browser. Use a private reading key to return on a different device or after clearing cookies.</p>
    {state.unlocked&&<><button className="bk-button bk-quiet" disabled={busy} onClick={()=>void run(async()=>{const result=await request<{code:string}>('recovery',{});setCode(result.code);})}>Get my private reading key</button>
      {code&&<><input className="bk-input" aria-label="Private reading key" readOnly value={code} onFocus={e=>e.target.select()}/><button className="bk-button bk-quiet" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(code);setStatus('Reading key copied. Keep it somewhere private.');})}>Copy reading key</button><p className="bk-small">Keep this key private. Anyone with it can access your reading session. It expires after one year.</p></>}
    </>}
    <form onSubmit={e=>{e.preventDefault();void run(async()=>{const restored=await request<ReaderState>('restore',{code:input.trim()});setInput('');setCode('');onChange(restored);location.assign(READ_PATH);});}}>
      <label className="bk-small">Sign in with an existing reading key<input className="bk-input" type="password" autoComplete="off" maxLength={200} required value={input} onChange={e=>setInput(e.target.value)} placeholder="Paste your private reading key"/></label>
      <button className="bk-button bk-primary" disabled={busy||!input.trim()}>{busy?'Please wait…':'Restore access & continue'}</button>
    </form>
    {status&&<p role="status" className="bk-small">{status}</p>}{error&&<ErrorBox message={error}/>}
  </details>;
}
function Landing({state,onChange}: {state:ReaderState;onChange:(s:ReaderState)=>void}) {
  const [back,setBack]=useState(false);
  const [reviews,setReviews]=useState<Review[]>([]);
  const [reviewError,setReviewError]=useState(false);
  useEffect(()=>{if(state.mode==='live')request<Review[]>('reviews').then(setReviews).catch(()=>setReviewError(true));},[state.mode]);
  return <div className="bk-world">
    <RouteHeader/>
    {state.mode==='demo'&&<aside className="bk-preview-note">DESIGN PREVIEW · Sample pages only. Full manuscript is not published.</aside>}
    <main className="bk-landing">
      <motion.div className="bk-landing-art" initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{duration:0.9,ease:EASE}}>
        <button className="bk-cover-toggle" aria-label={back?'View front cover':'View back cover'} onClick={()=>setBack(v=>!v)}><div className={'bk-cover bk-cover-two '+(back?'flipped':'')}><div className="bk-cover-front"><img src={FRONT} alt="Front cover"/></div><div className="bk-cover-back"><img src={BACK} alt="Back cover"/></div></div></button>
        <button className="bk-text-link" onClick={()=>setBack(v=>!v)}>{back?'View front cover':'View back cover'} ↻</button>
      </motion.div>
      <motion.div className="bk-landing-copy" initial={{opacity:0,y:22}} animate={{opacity:1,y:0}} transition={{duration:.85,ease:EASE,delay:.12}}>
        <span className="bk-kicker">SIVA K K · BOOK 01</span><h1 className="bk-title">THE PURPOSE OF <span lang="ta">வாழ்க்கை</span></h1>
        <p className="bk-subtitle">{SUBTITLE}</p>
        <p>What does it mean to live, rather than simply exist? A thoughtful journey across identity, expectations, attention, emotions, relationships and the time we have.</p>
        <div className="bk-meta"><span>12 chapters</span><span>115 pages</span><span>2027 · First edition</span></div>
        {state.unlocked?<div className="bk-gate"><h2>Your copy is unlocked.</h2><p>{state.completed?'You have completed the book. Revisit any page anytime.':'Your reading room is ready. Your place is saved automatically.'}</p><a className="bk-button bk-primary" href={READ_PATH}>{state.page>1?'Continue reading · Page '+state.page:'Open the book'} ↗</a></div>:<ShareGate state={state} onChange={onChange}/>}<ReaderAccess state={state} onChange={onChange}/>
      </motion.div>
    </main>
    <section className="bk-content-section"><span className="bk-kicker">Inside the book</span><h2>Twelve chapters. One life.</h2><div className="bk-index-grid">{chapters.slice(1,13).map(([name,page],i)=><div key={page}><span>{String(i+1).padStart(2,'0')}</span><strong>{name}</strong><small>p. {page}</small></div>)}</div></section>
    <section className="bk-content-section"><h2>Reader reflections</h2>{reviews.length?<div className="bk-review-grid">{reviews.map(r=><article key={r.id}><span className="bk-stars" aria-label={r.rating+' out of 5 stars'}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span><p>{r.review}</p><strong>{r.name}</strong></article>)}</div>:<p>{reviewError?'Reviews could not be loaded.':'Reviews will appear here after the author approves them.'}</p>}</section>
    <footer className="bk-footer">© 2027 Siva K K · First edition · All rights reserved. <a href="/">Return to portfolio</a></footer>
  </div>;
}

type Theme='paper'|'light'|'dark';
function loadPrefs(){
  try {return JSON.parse(localStorage.getItem('kk-book-prefs')||'{}') as {theme?:Theme;size?:number;sound?:boolean;text?:boolean;marks?:number[]};} catch{return {};}
}
function turnSound(){
  // A short, non-musical rustling sound, synthesized only after reader opt-in.
  try{
    const ctx=new AudioContext(), duration=.19, buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),d=buffer.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length)*.16;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=1650;filter.Q.value=.4;gain.gain.value=.14;source.connect(filter).connect(gain).connect(ctx.destination);source.start();source.onended=()=>{void ctx.close();};
  }catch{/* audio unavailable */}
}
function Page({data,number,total,readerId,textMode,fontSize,blank=false}: {data?:BookPage;number:number;total:number;readerId:string;textMode:boolean;fontSize:number;blank?:boolean}) {
  if(blank||number>total)return <div className="bk-page bk-blank" aria-hidden/>;
  return <div className={'bk-page '+(textMode?'bk-page-text':'')} aria-label={'Page '+number}>
    {!data?<div className="bk-page-wait">Preparing page {number}…</div>:data.image&&!textMode?<img src={data.image} alt={'Printed page '+number+'. Use Text view for accessible content.'} draggable={false} className="bk-printed-page"/>:<div className="bk-page-body" style={{fontSize:fontSize+'px'}} tabIndex={0}><div className="bk-page-eyebrow">THE PURPOSE OF வாழ்க்கை</div>{data.title&&<h2>{data.title}</h2>}<p>{data.text}</p></div>}
    <span className="bk-page-watermark" aria-hidden>© Siva K K · {readerId}</span><span className="bk-page-number">{number}</span>
  </div>;
}

function ReviewForm({state,onChange}: {state:ReaderState;onChange:(s:ReaderState)=>void}) {
  const [rating,setRating]=useState(0),[name,setName]=useState(''),[review,setReview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <div className="bk-review-form">
    <BookCover/><span className="bk-kicker">The final chapter</span><h1>Thank you for reading.</h1><p>What stayed with you? Share an honest reflection with the author.</p>
    {state.submitted?<div className="bk-success" role="status">{state.mode==='demo'?'Preview feedback saved in this browser.':'Your review was received and is awaiting moderation.'}</div>:<form onSubmit={async e=>{e.preventDefault();if(!rating||!review.trim()||!name.trim())return;setBusy(true);setError('');try{onChange(await change(state,'review',{rating,name:name.trim(),review:review.trim()}));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
      <fieldset><legend>Your rating</legend><div className="bk-rating">{[1,2,3,4,5].map(n=><button key={n} type="button" className={n<=rating?'chosen':''} onClick={()=>setRating(n)} aria-label={n+' stars'} aria-pressed={n===rating}>{n<=rating?'★':'☆'}</button>)}</div></fieldset>
      <label>Display name (required)<input className="bk-input" value={name} onChange={e=>setName(e.target.value)} maxLength={60} required placeholder="Your name"/></label>
      <label>Your reflection<textarea className="bk-input" value={review} onChange={e=>setReview(e.target.value)} required maxLength={1000} rows={4} placeholder="What did this book make you think about?"/></label>
      <p className="bk-small">Your rating, chosen name and review may appear publicly only after author approval. Do not include private contact information.</p>
      <button className="bk-button bk-primary" disabled={busy||rating===0||!review.trim()||!name.trim()}>{busy?'Sending…':'Submit review'}</button>
      {error&&<ErrorBox message={error}/>}
    </form>}
    <a className="bk-button bk-quiet" href={BOOK_PATH}>Back to book details</a>
    <a className="bk-text-link" href="/">Explore portfolio</a>
  </div>;
}

function Reader({state,onChange}: {state:ReaderState;onChange:(s:ReaderState)=>void}) {
  const total=state.mode==='demo'?demoPages.length:115;
  const wide=useMedia('(min-width: 900px) and (min-height: 560px)');
  const reduced=useReducedMotionPref();
  const [prefs]=useState(loadPrefs);
  const [theme,setTheme]=useState<Theme>(prefs.theme==='dark'||prefs.theme==='light'?prefs.theme:'paper');
  const [fontSize,setFontSize]=useState(Math.min(28,Math.max(14,prefs.size||19)));
  const [sound,setSound]=useState(!!prefs.sound),[textMode,setTextMode]=useState(!!prefs.text);
  const [marks,setMarks]=useState<number[]>(Array.isArray(prefs.marks)?prefs.marks.filter(n=>Number.isInteger(n)&&n>=1&&n<=total):[]);
  const [page,setPage]=useState(Math.max(1,Math.min(total,state.page||1)));
  const [opened,setOpened]=useState(state.page>1),[finished,setFinished]=useState(false),[closing,setClosing]=useState(false);
  const [panel,setPanel]=useState<'contents'|'settings'|null>(null);
  const [pages,setPages]=useState<Record<number,BookPage>>({});
  const cachedPages=useRef<Record<number,BookPage>>({});
  const loadingPages=useRef(new Map<number,Promise<void>>());
  const [error,setError]=useState(''),[progressError,setProgressError]=useState(''),[retry,setRetry]=useState(0);
  const [turn,setTurn]=useState<{old:number;next:number;direction:1|-1}|null>(null);
  const [saving,setSaving]=useState(false);
  const touch=useRef<{x:number;y:number}|null>(null);
  const flipTimer=useRef<number|undefined>(undefined);
  const step=wide?2:1;
  const current=wide?page-(page%2===0?1:0):page;
  const displayedEnd=Math.min(total,current+step-1);
  const getPage=useCallback(async(n:number)=>{
    if(n<1||n>total||cachedPages.current[n])return;
    if(loadingPages.current.has(n))return loadingPages.current.get(n);
    const task=(async()=>{
      const result:BookPage=state.mode==='demo'?{page:n,...demoPages[n-1]}:await request<BookPage>('page',undefined,'&page='+n);
      if(result.image){
        const img=new Image();img.src=result.image;
        try{await img.decode();}catch{/* img element retries */}
      }
      cachedPages.current[n]=result;
      setPages(old=>({...old,[n]:result}));
    })();
    loadingPages.current.set(n,task);
    try{await task;}finally{loadingPages.current.delete(n);}
  },[state.mode,total]);
  useEffect(()=>{try{localStorage.setItem('kk-book-prefs',JSON.stringify({theme,size:fontSize,sound,text:textMode,marks}));}catch{/* storage unavailable */}},[theme,fontSize,sound,textMode,marks]);
  useEffect(()=>{
    if(!opened)return;setError('');
    const ns=[current,current+1,current+2,current+3,current-1,current-2].filter(n=>n>=1&&n<=total);
    Promise.all(ns.map(getPage)).catch(e=>setError(e.message||'Unable to load pages.'));
  },[current,total,opened,getPage,retry]);
  useEffect(()=>{return ()=>window.clearTimeout(flipTimer.current);},[]);
  useEffect(()=>{
    if(!opened||finished||!pages[current])return;
    let active=true;
    saveProgress(state,page,displayedEnd).then(n=>{if(active){onChange(n);setProgressError('');}}).catch(e=>{if(active)setProgressError(e.message||'Progress could not be saved.');});
    return ()=>{active=false;};
  // State is updated by this effect; only a different visible page should trigger it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[current,page,opened,finished,!!pages[current],displayedEnd]);
  const go=useCallback((destination:number)=>{
    const bounded=Math.max(1,Math.min(total,destination));
    const target=wide?bounded-(bounded%2===0?1:0):bounded;
    if(turn||target===current||closing)return;
    setPanel(null);
    if(sound)turnSound();
    if(reduced){setPage(target);return;}
    setTurn({old:current,next:target,direction:target>current?1:-1});
    setPage(target);
    flipTimer.current=window.setTimeout(()=>setTurn(null),660);
  },[closing,current,reduced,sound,total,turn,wide]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(!opened||finished||panel||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement)?.tagName||''))return;if(e.key==='ArrowRight'){e.preventDefault();go(current+step);}if(e.key==='ArrowLeft'){e.preventDefault();go(current-step);}};
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[current,finished,go,opened,panel,step]);
  const complete=async()=>{
    if(saving||closing)return;setSaving(true);setProgressError('');
    try{const saved=await saveProgress(state,current,displayedEnd);const n=await change(saved,'complete',{page:displayedEnd});onChange(n);setClosing(true);if(sound)turnSound();flipTimer.current=window.setTimeout(()=>{setFinished(true);setClosing(false);},reduced?0:900);}
    catch(e){setProgressError((e as Error).message);}finally{setSaving(false);}
  };
  useEffect(()=>{
    if(!opened||finished||state.mode!=='live')return;
    const heartbeat=()=>{if(document.visibilityState==='visible')void request('heartbeat',{}).catch(()=>{});};
    heartbeat();
    const t=window.setInterval(heartbeat,30000);
    return ()=>clearInterval(t);
  },[opened,finished,state.mode]);
  const mark=()=>setMarks(m=>m.includes(current)?m.filter(n=>n!==current):[...m,current]);
  if(finished)return <div className="bk-world"><RouteHeader reader/><ReviewForm state={state} onChange={onChange}/></div>;
  return <div className={'bk-world bk-reader bk-theme-'+theme}>
    <RouteHeader reader/>
    {state.mode==='demo'&&<div className="bk-preview-note">DESIGN PREVIEW · Six sample pages; original text is not published.</div>}
    {!opened?<div className="bk-reader-open"><motion.div initial={{opacity:0,y:20,rotateY:-16}} animate={{opacity:1,y:0,rotateY:0}} transition={{duration:.9,ease:EASE}}><BookCover/></motion.div><h1>Open the book.</h1><p>{state.page>1?'Your place is waiting.':'Find a quiet moment. Turn the first page.'}</p><button className="bk-button bk-primary" onClick={()=>{if(sound)turnSound();setOpened(true);}}> {state.page>1?'Resume reading':'Begin reading'} ↗</button></div>:<>
      <div className="bk-reader-toolbar"><div><button className="bk-tool" aria-expanded={panel==='contents'} onClick={()=>setPanel(p=>p==='contents'?null:'contents')}>☰ Contents</button><button className="bk-tool" aria-pressed={marks.includes(current)} onClick={mark}>{marks.includes(current)?'★ Saved':'☆ Bookmark'}</button></div><div><button className="bk-tool" aria-pressed={textMode} onClick={()=>setTextMode(v=>!v)}>{textMode?'Print layout':'Text view'}</button><button className="bk-tool" aria-expanded={panel==='settings'} onClick={()=>setPanel(p=>p==='settings'?null:'settings')}>Aa Settings</button></div></div>
      {panel&&<aside className="bk-reader-panel" aria-label={panel==='contents'?'Contents and bookmarks':'Reader settings'}><button className="bk-icon bk-panel-close" onClick={()=>setPanel(null)} aria-label="Close panel">×</button>{panel==='contents'?<><h2>Contents</h2>{(state.mode==='demo'?demoPages.map((d,i)=>[d.title,i+1] as const):chapters).map(([title,n])=><button className="bk-list-item" key={n} onClick={()=>{go(n);setPanel(null);}}><span>{title}</span><small>{n}</small></button>)}<h2>Bookmarks</h2>{marks.length?marks.map(n=><div className="bk-bookmark-row" key={n}><button className="bk-list-item" onClick={()=>{go(n);setPanel(null);}}>Page {n}</button><button className="bk-icon" aria-label={'Remove bookmark '+n} onClick={()=>setMarks(m=>m.filter(v=>v!==n))}>×</button></div>):<p>No bookmarks yet.</p>}</>:<><h2>Reading settings</h2><div className="bk-themes">{(['paper','light','dark'] as const).map(t=><button key={t} aria-pressed={theme===t} className={'bk-theme-choice '+t} onClick={()=>setTheme(t)}>{t}</button>)}</div><label className="bk-setting">Text size <output>{fontSize}px</output><input type="range" min={14} max={28} value={fontSize} onChange={e=>{setFontSize(Number(e.target.value));setTextMode(true);}}/></label><label className="bk-checkbox"><input type="checkbox" checked={sound} onChange={e=>{setSound(e.target.checked);if(e.target.checked)turnSound();}}/> Page-turn sound</label><label className="bk-checkbox"><input type="checkbox" checked={textMode} onChange={e=>setTextMode(e.target.checked)}/> Accessible text layout</label></>}</aside>}
      {error&&<ErrorBox message={error} onRetry={()=>setRetry(n=>n+1)}/>}
      <motion.div className={'bk-spread-wrap '+(closing?'bk-closing':'')} initial={reduced?false:{opacity:0,scale:.94,rotateY:-20}} animate={{opacity:1,scale:1,rotateY:0}} transition={{duration:reduced?0:.8,ease:EASE}}>
        <div className={'bk-spread '+(wide?'bk-two':'bk-one')} onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e=>{if(!touch.current)return;const dx=e.changedTouches[0].clientX-touch.current.x,dy=e.changedTouches[0].clientY-touch.current.y;touch.current=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5)go(current+(dx<0?step:-step));}}>
          <Page data={pages[current]} number={current} total={total} readerId={state.id.slice(0,8)} textMode={textMode} fontSize={fontSize}/>
          {wide&&<Page data={pages[current+1]} number={current+1} total={total} readerId={state.id.slice(0,8)} textMode={textMode} fontSize={fontSize}/>}
          {turn&&!reduced&&<div aria-hidden className={'bk-turn '+(turn.direction===1?'forward':'backward')+' '+(wide?'double':'single')}><div className="bk-turn-front"><Page data={pages[turn.direction===1&&wide?turn.old+1:turn.old]} number={turn.direction===1&&wide?turn.old+1:turn.old} total={total} readerId="" textMode={textMode} fontSize={fontSize}/></div><div className="bk-turn-back"><Page data={pages[turn.direction===-1&&wide?turn.next+1:turn.next]} number={turn.direction===-1&&wide?turn.next+1:turn.next} total={total} readerId="" textMode={textMode} fontSize={fontSize}/></div></div>}
          <button className="bk-corner bk-prev" aria-label="Previous page" disabled={current===1||!!turn} onClick={()=>go(current-step)}>‹</button>
          <button className="bk-corner bk-next" aria-label="Next page" disabled={displayedEnd>=total||!!turn} onClick={()=>go(current+step)}>›</button>
        </div>
        {closing&&<div className="bk-close-cover"><img src={FRONT} alt="Closing book"/></div>}
      </motion.div>
      <div className="bk-reader-bottom"><div className="bk-progress-track" role="progressbar" aria-label="Reading position" aria-valuemin={0} aria-valuemax={total} aria-valuenow={displayedEnd}><span style={{width:(displayedEnd/total*100)+'%'}}/></div><div className="bk-reader-controls"><button className="bk-button bk-quiet" disabled={current===1||!!turn} onClick={()=>go(current-step)}>← Previous</button><label className="bk-page-status">Page {current}{wide&&displayedEnd>current?'–'+displayedEnd:''} / {total}<input aria-label="Jump to page" type="range" min={1} max={total} value={current} onChange={e=>go(Number(e.target.value))}/></label>{displayedEnd>=total?<button className="bk-button bk-primary" disabled={saving||closing||!pages[displayedEnd]} onClick={complete}>{saving?'Saving…':'Finish book'}</button>:<button className="bk-button bk-quiet" disabled={!!turn} onClick={()=>go(current+step)}>Next →</button>}</div>{progressError&&<ErrorBox message={progressError}/>}<p className="bk-small">Swipe or use arrow keys to turn pages. Your place is saved automatically. Use your private reading key in Book details to return on another device.</p></div>
    </>}
  </div>;
}

type Metrics={visitors:number;unlocked:number;completed:number;referrals:number;shares:number;pending:number;average:number|null;reading_seconds:number;pages:{page:number;views:number}[]};
function Admin(){
  const [password,setPassword]=useState(''),[metrics,setMetrics]=useState<Metrics|null>(null),[reviews,setReviews]=useState<Review[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const reload=async()=>{const d=await request<{metrics:Metrics;reviews:Review[]}>('admin');setMetrics(d.metrics);setReviews(d.reviews);};
  useEffect(()=>{reload().catch(()=>{});},[]);
  return <div className="bk-world"><RouteHeader/><main className="bk-admin"><span className="bk-kicker">Author access</span><h1>Book dashboard</h1>{metrics?<><div className="bk-admin-grid">{Object.entries({Visitors:metrics.visitors,Unlocked:metrics.unlocked,Completed:metrics.completed,Referrals:metrics.referrals,'Self-confirmed shares':metrics.shares,'Pending reviews':metrics.pending,'Approved average':metrics.average??'—','Reader time (min)':Math.round(metrics.reading_seconds/60)}).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div><h2>Page readership</h2><div className="bk-metrics-bars">{metrics.pages.map(p=><div key={p.page}><span>p. {p.page}</span><meter min={0} max={Math.max(1,...metrics.pages.map(v=>v.views))} value={p.views}/><span>{p.views}</span></div>)}</div><h2>Review moderation</h2>{reviews.length===0&&<p>No reviews yet.</p>}{reviews.map(r=><article className="bk-admin-review" key={r.id}><strong>{r.name} · {r.rating}/5 · {r.status}</strong><p>{r.review}</p><div>{['approved','rejected','pending'].filter(s=>s!==r.status).map(s=><button className="bk-button bk-quiet" key={s} disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await request('moderate',{id:r.id,status:s});await reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>{s==='approved'?'Approve':s==='rejected'?'Reject':'Hide'}</button>)}</div></article>)}<button className="bk-button bk-quiet" onClick={async()=>{await request('logout',{});setMetrics(null);setReviews([]);}}>Sign out</button></>:<form className="bk-gate" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await request('login',{password});setPassword('');await reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><h2>Private author dashboard</h2><p>Live metrics and moderation require the private book service to be configured. No sample statistics are shown.</p><label>Author password<input type="password" autoComplete="current-password" className="bk-input" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="bk-button bk-primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>}{error&&<ErrorBox message={error}/>}</main></div>;
}

export default function BookRoutes(){
  const [state,setState]=useState<ReaderState|null>(null);
  const [error,setError]=useState('');
  const admin=location.pathname.startsWith('/admin/books');
  const read=location.pathname.replace(/\/$/,'')===READ_PATH;
  const refresh=useCallback(()=>{setError('');loadReader().then(setState).catch(e=>setError(e.message||'Unable to connect to the reading room.'));},[]);
  useEffect(()=>{document.title=admin?'Author dashboard · Siva KK':TITLE+' · Siva KK';if(!admin)refresh();},[admin,refresh]);
  if(admin)return <Admin/>;
  if(error)return <div className="bk-world"><RouteHeader/><main className="bk-admin"><ErrorBox message={error} onRetry={refresh}/></main></div>;
  if(!state)return <div className="bk-world"><RouteHeader/><div className="bk-route-loading">Opening the reading room…</div></div>;
  if(read&&state.unlocked)return <Reader state={state} onChange={setState}/>;
  return <Landing state={state} onChange={setState}/>;
}
