"""Shrinks the site's pictures for the web, keeping them high resolution: art up to 3200 px on the long side
(JPEG quality 88, PNGs near-lossless), wall items ~2.5x their size on screen, plus ~1000 px gallery previews
in images/thumbs/. Run from the site folder after adding pictures:  python tools/shrink-images.py
Needs Pillow and pngquant (pip install pillow pngquant-cli)."""
import os, re, subprocess, shutil
from PIL import Image, ImageOps
from concurrent.futures import ProcessPoolExecutor
Image.MAX_IMAGE_PIXELS = None
EXCL=('images/gamedesign/secondchance','images/gamedesign/kungfugame','images/gamedesign/dragondoor','images/gamedesign/masterbedroom','images/gamedesign/needleinahaystack','images/gamedesign/world','images/3Dmodels/models','images/thumbs')
html=open('index.html').read()
wall=html[html.index('<div class="wall" id="wall">'):html.index('<div class="game-launch"')]
intro=html[html.index('<div class="intro"'):html.index('<div id="viewport">')]
HOME=set(re.findall(r'(?:src|data-preview)="([^"]+)"',wall+intro)) | {'images/avatar-body.PNG','images/nameplate.PNG','images/light-off.PNG','images/lighting-color.PNG','images/about-notebook.PNG'}

def save_png(im, out, q='85-98'):
    tmp = out + '.tmp.png'
    im.save(tmp)                                   # plain save, then pngquant
    r = subprocess.run(['pngquant', '--quality=' + q, '--speed=3', '--force', '--output', out + '.q.png', tmp], capture_output=True)
    if r.returncode == 0 and os.path.getsize(out + '.q.png') < os.path.getsize(tmp): os.replace(out + '.q.png', tmp)
    elif os.path.exists(out + '.q.png'): os.remove(out + '.q.png')
    return tmp

def fit(im, m):
    w, h = im.size; k = m / max(w, h)
    return im.resize((round(w * k), round(h * k)), Image.LANCZOS) if k < 1 else im

def encode(im, path, out, maxside, q, pq='85-98'):
    png = path.lower().endswith('.png')
    im2 = fit(im, maxside)
    if png:
        tmp = save_png(im2, out, pq)
    else:
        tmp = out + '.tmp.jpg'
        im2.convert('RGB').save(tmp, 'JPEG', quality=q, progressive=True, optimize=True)
    return tmp

def job(p):
    size0 = os.path.getsize(p); res = [p, size0, size0, 0]
    try:
        im = Image.open(p); im = ImageOps.exif_transpose(im)
        if im.mode == 'P': im = im.convert('RGBA')
        if im.mode == 'CMYK': im = im.convert('RGB')
        home = p in HOME
        # 1. the file itself, smaller (same name, same format)
        if size0 > 150_000:
            tmp = encode(im, p, p, 1700 if home else 3200, 88, '70-95' if home else '85-98')   # wall decor: lighter; art: near-lossless
            if os.path.getsize(tmp) < size0 * 0.92: os.replace(tmp, p)
            else: os.remove(tmp)
        res[2] = os.path.getsize(p)
        # 2. a gallery preview, for anything shown in a page
        if not home and res[2] > 220_000:
            t = 'images/thumbs/' + p[len('images/'):]
            os.makedirs(os.path.dirname(t), exist_ok=True)
            tmp = encode(im, p, t, 1000, 80)
            os.replace(tmp, t); res[3] = os.path.getsize(t)
    except Exception as e:
        print('ERR', p, e)
    return res

if __name__ == '__main__':
    files=[]
    for d,_,fs in os.walk('images'):
        if d.startswith(EXCL): continue
        for f in fs:
            if f.lower().endswith(('.jpg','.jpeg','.png')): files.append(os.path.join(d,f))
    with ProcessPoolExecutor(2) as ex: out=list(ex.map(job, files))
    b=sum(r[1] for r in out); a=sum(r[2] for r in out); t=sum(r[3] for r in out)
    print(f'{len(out)} images: {b/1e6:.0f} MB -> {a/1e6:.0f} MB, previews {sum(1 for r in out if r[3])} ({t/1e6:.1f} MB)')
    for r in sorted(out, key=lambda r: -r[1])[:12]: print(f'  {r[0]}: {r[1]/1e6:.1f} -> {r[2]/1e6:.2f} MB, preview {r[3]/1e3:.0f} KB')
