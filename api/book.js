// Vercel Node function. All book contents, visitor sessions and review writes are server-side.
import { createHmac, timingSafeEqual, randomUUID, createHash } from 'node:crypto';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TTL = 60*60*24*90;
class HttpError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new HttpError(status,message);};
const fixed=(a,b)=>timingSafeEqual(createHash('sha256').update(String(a)).digest(),createHash('sha256').update(String(b)).digest());
function config(){
  const base=process.env.SUPABASE_URL?.replace(/\/$/,'');
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret=process.env.BOOK_SESSION_SECRET;
  if(!base||!key||!secret||secret.length<32)fail(503,'Private reading service is not configured.');
  const u=new URL(base);if(u.protocol!=='https:')fail(503,'Invalid private service configuration.');
  return {base,key,secret};
}
function signed(payload,cfg,ttl=TTL){
  const v=payload+'.'+(Math.floor(Date.now()/1000)+ttl);
  return v+'.'+createHmac('sha256',cfg.secret).update(v).digest('base64url');
}
function verify(value,cfg){
  if(!value||typeof value!=='string')return null;
  const parts=value.split('.');
  if(parts.length!==3||!/^\d+$/.test(parts[1])||Number(parts[1])<Date.now()/1000)return null;
  const signature=createHmac('sha256',cfg.secret).update(parts[0]+'.'+parts[1]).digest('base64url');
  return fixed(signature,parts[2])?parts[0]:null;
}
function cookies(req){return Object.fromEntries(String(req.headers.cookie||'').split(';').map(c=>c.trim().split(/=(.*)/s).slice(0,2)));}
function setCookie(res,name,value,maxAge=TTL){res.setHeader('Set-Cookie',name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge);}
function db(cfg,path,method='GET',body,prefer='return=representation'){
  return fetch(cfg.base+'/rest/v1/'+path,{method,headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key,'Content-Type':'application/json',Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)}).then(async r=>{
    if(!r.ok){console.error('Book database request failed',r.status);fail(503,'The reading service is temporarily unavailable.');}
    const t=await r.text();return t?JSON.parse(t):null;
  });
}
const rpc=(cfg,name,args)=>db(cfg,'rpc/'+name,'POST',args);
async function limit(cfg,key,max,seconds=60){
  if(!await rpc(cfg,'book_rate_hit',{p_key:key,p_limit:max,p_seconds:seconds}))fail(429,'Please wait before trying again.');
}
function ipKey(req,cfg){
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  return createHmac('sha256',cfg.secret).update(ip).digest('hex');
}
const readerQuery=(id)=>'book_readers?id=eq.'+id;
async function existing(cfg,id){if(!UUID.test(id||''))return null;return (await db(cfg,readerQuery(id)+'&select=*'))[0]||null;}
async function state(cfg,row){
  const review=await db(cfg,'book_reviews?reader_id=eq.'+row.id+'&select=id&limit=1');
  return {mode:'live',id:row.id,shares:row.shares,unlocked:row.shares===3,page:row.page,completed:row.completed,submitted:review.length>0};
}
function integer(value,min,max){const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)fail(400,'Invalid input.');return n;}
function string(value,max){if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail(400,'Invalid input.');return value.trim();}
function input(req){let b=req.body;if(typeof b==='string'){if(b.length>10000)fail(413,'Request too large.');try{b=JSON.parse(b);}catch{fail(400,'Invalid request.');}}if(!b||typeof b!=='object'||Array.isArray(b)||JSON.stringify(b).length>10000)fail(400,'Invalid request.');return b;}
function sameOrigin(req){
 const origin=req.headers.origin;
 if(!origin||origin!=='https://'+req.headers.host)fail(403,'Invalid request origin.');
}
async function storedPage(cfg,page){const row=(await db(cfg,'book_pages?page=eq.'+page+'&select=page,text,path'))[0];if(!row)fail(503,'This page has not been uploaded.');return row;}
const getActions=['state','page','image','reviews','admin'];
const postActions=['confirm','progress','heartbeat','complete','review','login','logout','moderate','recovery','restore'];
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 const json=(code,body)=>res.status(code).json(body);
 try{
  const action=String(req.query.action||'state');
  if(!getActions.includes(action)&&!postActions.includes(action))fail(404,'Unknown action.');
  if((getActions.includes(action)&&req.method!=='GET')||(postActions.includes(action)&&req.method!=='POST'))fail(405,'Method not allowed.');
  if(process.env.BOOK_MODE!=='live'){
    if(action==='state')return json(200,{mode:'demo'});
    if(action==='reviews')return json(200,[]);
    fail(503,'Preview only. Private reader service is not configured.');
  }
  const cfg=config(),jar=cookies(req);
  if(req.method==='POST')sameOrigin(req);
  const id=verify(jar.kk_reader,cfg);
  if(action==='state'){
    let row=await existing(cfg,id);
    if(!row){
      await limit(cfg,'new:'+ipKey(req,cfg),25,3600);
      const ref=String(req.query.ref||'');
      const referrer=UUID.test(ref)?await existing(cfg,ref):null;
      row=(await db(cfg,'book_readers','POST',{id:randomUUID(),referred_by:referrer?.id||null}))[0];
    }
    setCookie(res,'kk_reader',signed(row.id,cfg));
    return json(200,await state(cfg,row));
  }
  // Recovery credentials are purpose-bound, never the public referral ID.
  if(action==='restore'){
    await limit(cfg,'restore:'+ipKey(req,cfg),10,900);
    const b=input(req);
    const key=typeof b.code==='string'&&b.code.length<=200?verify(b.code.trim(),cfg):null;
    const target=key?.startsWith('resume:')?key.slice(7):null;
    const row=await existing(cfg,target);
    if(!row||row.shares!==3)fail(401,'Invalid or expired reading key.');
    setCookie(res,'kk_reader',signed(row.id,cfg));
    return json(200,await state(cfg,row));
  }
  if(action==='reviews'){
    const rows=await db(cfg,'book_reviews?status=eq.approved&select=id,name,rating,review,created_at&order=created_at.desc&limit=40');
    return json(200,rows);
  }
  if(action==='login'){
    await limit(cfg,'login:'+ipKey(req,cfg),5,900);
    const password=process.env.BOOK_ADMIN_PASSWORD;
    if(!password||password.length<12)fail(503,'Author access is not configured.');
    const b=input(req);
    if(typeof b.password!=='string'||b.password.length>512||!fixed(b.password,password))fail(401,'Incorrect password.');
    // Short-lived admin token, distinct from reader identity.
    const v='admin.'+(Math.floor(Date.now()/1000)+3600*4);
    const token=v+'.'+createHmac('sha256',cfg.secret).update(v).digest('base64url');
    setCookie(res,'kk_book_admin',token,14400);return json(200,{ok:true});
  }
  if(['admin','moderate','logout'].includes(action)){
    if(verify(jar.kk_book_admin,cfg)!=='admin')fail(401,'Author sign-in is required.');
    if(action==='logout'){setCookie(res,'kk_book_admin','',0);return json(200,{ok:true});}
    if(action==='admin'){
      const [metrics,reviews]=await Promise.all([rpc(cfg,'book_metrics',{}),db(cfg,'book_reviews?select=id,name,rating,review,status,created_at&order=created_at.desc&limit=200')]);
      return json(200,{metrics,reviews});
    }
    const b=input(req);if(!UUID.test(b.id||'')||!['pending','approved','rejected'].includes(b.status))fail(400,'Invalid review action.');
    await db(cfg,'book_reviews?id=eq.'+b.id,'PATCH',{status:b.status});return json(200,{ok:true});
  }
  let row=await existing(cfg,id);
  if(!row)fail(401,'Open book details to initialize your reader session.');
  await limit(cfg,'reader:'+row.id,120,60);
  if(action==='confirm'){
    if(row.shares<3)await rpc(cfg,'book_confirm',{p_id:row.id});
    return json(200,await state(cfg,await existing(cfg,row.id)));
  }
  if(row.shares!==3)fail(403,'Confirm three shares before opening the book.');
  if(action==='recovery'){
    return json(200,{code:signed('resume:'+row.id,cfg,365*24*60*60)});
  }
  if(action==='page'||action==='image'){
    const page=integer(req.query.page,1,115),meta=await storedPage(cfg,page);
    if(action==='page')return json(200,{page,text:meta.text,image:'/api/book?action=image&page='+page});
    if(!/^pages\/\d{3}\.webp$/.test(meta.path))fail(503,'Invalid page asset.');
    const image=await fetch(cfg.base+'/storage/v1/object/authenticated/vaazhkai-private/'+meta.path,{headers:{Authorization:'Bearer '+cfg.key,apikey:cfg.key}});
    if(!image.ok)fail(503,'Page image is unavailable.');
    res.setHeader('Content-Type','image/webp');return res.status(200).send(Buffer.from(await image.arrayBuffer()));
  }
  const b=input(req);
  if(action==='heartbeat'){await rpc(cfg,'book_heartbeat',{p_id:row.id});return json(200,{ok:true});}
  if(action==='progress'){
    const page=integer(b.page,1,115),viewed=integer(b.viewed,page,Math.min(115,page+1));
    await rpc(cfg,'book_progress',{p_id:row.id,p_page:page,p_viewed:viewed});
  }else if(action==='complete'){
    if(integer(b.page,1,115)!==115)fail(400,'Reach the final page first.');
    if(row.furthest<115)fail(409,'Please allow the final page to save before finishing.');
    await db(cfg,readerQuery(row.id),'PATCH',{completed:true,last_seen:new Date().toISOString()});
  }else if(action==='review'){
    if(!row.completed)fail(403,'Finish the book before submitting a review.');
    const prior=await db(cfg,'book_reviews?reader_id=eq.'+row.id+'&select=id');
    if(prior.length)fail(409,'Your review has already been submitted.');
    await db(cfg,'book_reviews','POST',{reader_id:row.id,name:string(b.name,60),rating:integer(b.rating,1,5),review:string(b.review,1000),status:'pending'});
  }
  return json(200,await state(cfg,await existing(cfg,row.id)));
 }catch(e){if(!(e instanceof HttpError))console.error('Book API error',e?.name||'Error');return json(e.status||500,{error:e.status?e.message:'The reading service is temporarily unavailable.'});}
}
