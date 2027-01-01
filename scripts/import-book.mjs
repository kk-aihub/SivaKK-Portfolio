// Run locally, AFTER creating the private bucket and tables with supabase/book.sql.
// Usage: node --env-file=.env.book.local scripts/import-book.mjs /path/to/extracted/private-book
import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
const dir=resolve(process.argv[2]||'private-book');
const base=process.env.SUPABASE_URL?.replace(/\/$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!base||!key||new URL(base).protocol!=='https:')throw Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your private environment.');
const headers={apikey:key,Authorization:'Bearer '+key};
const pages=JSON.parse(await readFile(join(dir,'pages.json'),'utf8'));
if(!Array.isArray(pages)||pages.length!==100||pages.some((p,i)=>p.page!==i+1||p.path!=='pages/'+String(i+1).padStart(3,'0')+'.webp'||typeof p.text!=='string'))throw Error('Expected an intact 100-page private edition.');
const names=await readdir(join(dir,'pages'));
if(names.length!==100)throw Error('Page assets are incomplete.');
const bucket=await fetch(base+'/storage/v1/bucket/vaazhkai-private',{headers});
if(!bucket.ok||(await bucket.json()).public!==false)throw Error('Bucket must exist and be private before upload.');
for (const page of pages){
 const image=await readFile(join(dir,page.path));
 const r=await fetch(base+'/storage/v1/object/vaazhkai-private/'+page.path,{method:'POST',headers:{...headers,'Content-Type':'image/webp','x-upsert':'true'},body:image});
 if(!r.ok)throw Error('Private page upload failed at page '+page.page+' (HTTP '+r.status+').');
 if(page.page%10===0)console.log('Uploaded '+page.page+'/100');
}
const r=await fetch(base+'/rest/v1/book_pages?on_conflict=page',{method:'POST',headers:{...headers,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(pages)});
if(!r.ok)throw Error('Page metadata upload failed (HTTP '+r.status+').');
const check=await fetch(base+'/rest/v1/book_pages?select=page&order=page.asc',{headers});
if(!check.ok||(await check.json()).length!==100)throw Error('Could not verify 100 imported pages.');
console.log('Verified all 100 private pages. Keep BOOK_MODE=demo until a protected live-content preview is approved.');
