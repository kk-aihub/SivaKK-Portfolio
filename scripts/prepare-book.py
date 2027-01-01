"""Create a PRIVATE import package from a finished 115-page PDF.
Requires Python, Pillow, and Poppler (pdfinfo, pdftoppm, pdftotext).
Never place its output under public/ or commit it to a repository.
"""
import argparse, json, pathlib, subprocess, tempfile
from PIL import Image
parser=argparse.ArgumentParser()
parser.add_argument('pdf',type=pathlib.Path)
parser.add_argument('out',type=pathlib.Path)
args=parser.parse_args()
pdf=args.pdf.resolve()
out=args.out.resolve()
if 'public' in out.parts: raise SystemExit('Refusing to write private pages in public/')
info=subprocess.check_output(['pdfinfo',str(pdf)],text=True)
if not any(line.startswith('Pages:') and line.split()[-1]=='115' for line in info.splitlines()): raise SystemExit('Expected exactly 115 pages.')
out.mkdir(parents=True,exist_ok=False)
(out/'pages').mkdir()
pages=[]
with tempfile.TemporaryDirectory() as d:
    prefix=str(pathlib.Path(d)/'page')
    subprocess.run(['pdftoppm','-scale-to','1600','-png',str(pdf),prefix],check=True)
    extracted=subprocess.check_output(['pdftotext','-enc','UTF-8',str(pdf),'-']).decode('utf-8').split('\f')
    if len(extracted)<115: raise SystemExit('Page text extraction was incomplete.')
    for n,p in enumerate(sorted(pathlib.Path(d).glob('page-*.png')),1):
        if n>115: raise SystemExit('Too many pages')
        name=f'pages/{n:03d}.webp'
        with Image.open(p) as im: im.convert('RGB').save(out/name,'WEBP',quality=88,method=4)
        text=extracted[n-1].strip()
        if n==1 and 'வாழ்க்கை' not in text: text=text.replace('THE PURPOSE OF','THE PURPOSE OF வாழ்க்கை',1)
        if not text: text='Illustrated page. Switch to print layout to view the artwork.'
        pages.append({'page':n,'text':text,'path':name})
if len(pages)!=115: raise SystemExit('Missing rendered pages')
(out/'pages.json').write_text(json.dumps(pages,ensure_ascii=False),encoding='utf-8')
print('Prepared 115 pages for private storage.')
