export type ReaderState = { mode: 'demo' | 'live'; id: string; shares: number; unlocked: boolean; page: number; completed: boolean; submitted: boolean };
export type Review = { id: string; name: string; rating: number; review: string; status?: string; created_at?: string };
export type BookPage = { page: number; title?: string; text: string; image?: string };
const key = 'kk-book-demo-v1';
export function demoState(): ReaderState {
  const initial: ReaderState = {mode:'demo',id:'preview',shares:0,unlocked:false,page:1,completed:false,submitted:false};
  try { const v=localStorage.getItem(key); return v ? {...initial,...JSON.parse(v),mode:'demo',id:'preview'} : initial; } catch {return initial;}
}
export function saveDemo(state: ReaderState) { try {localStorage.setItem(key,JSON.stringify(state));} catch {/* local storage unavailable */} return state; }
export async function request<T>(action: string, data?: object, query = ''): Promise<T> {
  const response = await fetch('/api/book?action='+encodeURIComponent(action)+query, {
    method: data ? 'POST':'GET', headers: data ? {'Content-Type':'application/json'}:undefined,
    credentials:'same-origin', cache:'no-store', keepalive:action==='progress', body:data?JSON.stringify(data):undefined,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Unable to connect. Please try again.');
  return body as T;
}
export async function loadReader(): Promise<ReaderState> {
  if (['localhost','127.0.0.1'].includes(location.hostname)) {
    try { const r=await request<ReaderState>('state'); return r.mode==='demo'?demoState():r; } catch {return demoState();}
  }
  const ref=new URLSearchParams(location.search).get('ref');
  const state=await request<ReaderState>('state',undefined,ref?'&ref='+encodeURIComponent(ref):'');
  if(state.mode==='demo')return demoState();
  // Replay only an unacknowledged position belonging to this reader session.
  const pending=readPending(state.id);
  if(state.unlocked&&pending){
    try{return await saveProgress(state,pending.page,pending.viewed);}catch{return {...state,page:pending.page};}
  }
  return state;
}
export async function change(state: ReaderState, action: 'confirm'|'progress'|'complete'|'review', data: Record<string,unknown>={}): Promise<ReaderState> {
  if(state.mode==='live') return request<ReaderState>(action,data);
  const n={...demoState()};
  if(action==='confirm'){n.shares=Math.min(3,n.shares+1);n.unlocked=n.shares===3;}
  if(action==='progress') n.page=Number(data.page);
  if(action==='complete') n.completed=true;
  if(action==='review') n.submitted=true;
  return saveDemo(n);
}

type PendingProgress={page:number;viewed:number;stamp:string};
const pendingKey=(id:string)=>'kk-book-pending-'+id;
function readPending(id:string):PendingProgress|null{
  try{const p=JSON.parse(localStorage.getItem(pendingKey(id))||'null');return p&&Number.isInteger(p.page)&&p.page>=1&&p.page<=115&&Number.isInteger(p.viewed)&&p.viewed>=p.page&&p.viewed<=Math.min(115,p.page+1)&&typeof p.stamp==='string'?p:null;}catch{return null;}
}
let progressTail:Promise<unknown>=Promise.resolve();
export function saveProgress(state:ReaderState,page:number,viewed:number):Promise<ReaderState>{
  if(state.mode==='demo')return change(state,'progress',{page,viewed});
  const pending={page,viewed,stamp:Date.now()+':'+Math.random()};
  try{localStorage.setItem(pendingKey(state.id),JSON.stringify(pending));}catch{/* optional backup */}
  const task=progressTail.catch(()=>{}).then(async()=>{
    const saved=await change(state,'progress',{page,viewed});
    try{if(readPending(state.id)?.stamp===pending.stamp)localStorage.removeItem(pendingKey(state.id));}catch{/* optional backup */}
    return saved;
  });
  progressTail=task;
  return task;
}
