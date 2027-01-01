import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/book.js';

function call(action,method='GET',body, cookie='',extra={}){
  const output={headers:{},status:200,body:null};
  const req={method,query:{action,...extra.query},headers:{host:'example.test',origin:'https://example.test',cookie,...extra.headers},socket:{remoteAddress:'127.0.0.1'},body};
  const res={setHeader(k,v){output.headers[k]=v;},status(c){output.status=c;return this;},json(b){output.body=b;return output;},send(b){output.body=b;return output;}};
  return handler(req,res).then(()=>output);
}
test('preview is safe; live content and review moderation require server authorization',async()=>{
  const env={...process.env},originalFetch=globalThis.fetch;
  try{
    delete process.env.BOOK_MODE;
    assert.deepEqual((await call('state')).body,{mode:'demo'});
    assert.equal((await call('page','GET',undefined,'',{query:{page:1}})).status,503);
    assert.equal((await call('login','POST',{password:'guess'})).status,503);
    process.env.BOOK_MODE='live';
    delete process.env.SUPABASE_URL;
    assert.equal((await call('state')).status,503);
    process.env.SUPABASE_URL='https://private.example.test';
    process.env.SUPABASE_SERVICE_ROLE_KEY='mock-service-role';
    process.env.BOOK_SESSION_SECRET='test-secret-not-a-real-secret-1234567890';
    process.env.BOOK_ADMIN_PASSWORD='test-passphrase-not-real';
    const readers=new Map(),reviews=[];
    const toJson=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
    globalThis.fetch=async (url,init={})=>{
      const u=new URL(url),path=u.pathname.replace('/rest/v1/',''),method=init.method||'GET',b=init.body?JSON.parse(init.body):{};
      assert.equal(init.headers.Authorization,'Bearer mock-service-role');
      if(path==='rpc/book_rate_hit')return toJson(true);
      if(path==='book_readers'){
        const id=u.searchParams.get('id')?.slice(3);
        if(method==='POST'){const row={...b,shares:0,page:1,furthest:0,completed:false};readers.set(row.id,row);return toJson([row]);}
        if(method==='PATCH'){Object.assign(readers.get(id),b);return toJson([readers.get(id)]);}
        return toJson(readers.has(id)?[readers.get(id)]:[]);
      }
      if(path==='rpc/book_confirm'){const row=readers.get(b.p_id);row.shares=Math.min(3,row.shares+1);return toJson(null);}
      if(path==='rpc/book_progress'){Object.assign(readers.get(b.p_id),{page:b.p_page,furthest:b.p_viewed});return toJson(null);}
      if(path==='rpc/book_heartbeat')return toJson(null);
      if(path==='book_pages')return toJson([{page:115,text:'Private mocked page',path:'pages/115.webp'}]);
      if(path==='book_reviews'){
        if(method==='POST'){reviews.push({...b,id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'});return toJson([b]);}
        if(method==='PATCH'){reviews[0].status=b.status;return toJson(reviews);}
        if(u.searchParams.get('status')==='eq.approved')return toJson(reviews.filter(r=>r.status==='approved'));
        if(u.searchParams.has('reader_id'))return toJson(reviews.filter(r=>'eq.'+r.reader_id===u.searchParams.get('reader_id')));
        return toJson(reviews);
      }
      if(path==='rpc/book_metrics')return toJson({visitors:readers.size});
      throw Error('Unexpected mock request '+path);
    };
    assert.equal((await call('page','GET',undefined,'',{query:{page:1}})).status,401);
    const initial=await call('state');assert.equal(initial.status,200);
    const cookie=initial.headers['Set-Cookie'].split(';')[0];
    assert(initial.headers['Set-Cookie'].includes('HttpOnly'));
    assert.equal((await call('page','GET',undefined,cookie,{query:{page:1}})).status,403);
    assert.equal((await call('confirm','POST',{},cookie,{headers:{origin:'https://other.test'}})).status,403);
    assert.equal((await call('page','GET',undefined,cookie+'tampered',{query:{page:1}})).status,401);
    for(let i=1;i<=3;i++){const c=await call('confirm','POST',{},cookie);assert.equal(c.body.shares,i);}
    assert.equal((await call('confirm','POST',{},cookie)).body.shares,3);
    // A referral ID or ordinary cookie is not a recovery credential.
    assert.equal((await call('restore','POST',{code:initial.body.id})).status,401);
    assert.equal((await call('restore','POST',{code:cookie.split('=')[1]})).status,401);
    assert.equal((await call('recovery','POST',{},'')).status,401);
    const recovery=await call('recovery','POST',{},cookie);
    assert.equal(recovery.status,200);
    assert.equal((await call('restore','POST',{code:recovery.body.code+'x'})).status,401);
    assert.equal((await call('page','GET',undefined,'kk_reader='+recovery.body.code,{query:{page:1}})).status,401);
    assert.equal((await call('restore','POST',{code:recovery.body.code},'',{headers:{origin:'https://other.test'}})).status,403);
    await call('progress','POST',{page:32,viewed:33},cookie);
    const restore=await call('restore','POST',{code:recovery.body.code});
    assert.equal(restore.status,200);assert.equal(restore.body.id,initial.body.id);
    assert.equal(restore.body.unlocked,true);assert.equal(restore.body.page,32);
    const restoredCookie=restore.headers['Set-Cookie'].split(';')[0];
    const revisited=await call('state','GET',undefined,restoredCookie);
    assert.equal(revisited.body.page,32);
    assert(revisited.headers['Set-Cookie'].includes('Max-Age=7776000'));
    assert.equal((await call('page','GET',undefined,restoredCookie,{query:{page:1}})).status,200);
    const pg=await call('page','GET',undefined,cookie,{query:{page:115}});assert.equal(pg.body.text,'Private mocked page');
    assert.equal(pg.headers['Cache-Control'],'private, no-store, max-age=0');
    assert.equal((await call('review','POST',{rating:5,name:'Test',review:'test'},cookie)).status,403);
    assert.equal((await call('complete','POST',{page:115},cookie)).status,409);
    assert.equal((await call('progress','POST',{page:114,viewed:115},cookie)).status,200);
    assert.equal((await call('complete','POST',{page:115},cookie)).body.completed,true);
    assert.equal((await call('review','POST',{rating:5,name:'Test',review:'test'},cookie)).body.submitted,true);
    assert.equal(reviews[0].status,'pending');
    assert.equal((await call('reviews')).body.length,0);
    assert.equal((await call('admin')).status,401);
    assert.equal((await call('login','POST',{password:'wrong'})).status,401);
    const login=await call('login','POST',{password:process.env.BOOK_ADMIN_PASSWORD});
    assert.equal(login.status,200);
    const admin=login.headers['Set-Cookie'].split(';')[0];
    assert.equal((await call('admin','GET',undefined,admin)).status,200);
    assert.equal((await call('moderate','POST',{id:reviews[0].id,status:'approved'},cookie)).status,401);
    assert.equal((await call('moderate','POST',{id:reviews[0].id,status:'approved'},admin)).status,200);
    assert.equal((await call('reviews')).body.length,1);
  }finally{globalThis.fetch=originalFetch;for(const k of Object.keys(process.env))if(!(k in env))delete process.env[k];Object.assign(process.env,env);}
});
