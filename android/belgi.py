# Logotipdan hamma belgilarni yasaydi: python3 android/belgi.py logo.png [fon rangi]
import sys, os
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); R = H + '/app/src/main/res/'; P = H + '/../public/'
im = Image.open(sys.argv[1]).convert('RGBA'); n = max(im.size)
fon = sys.argv[2] if len(sys.argv) > 2 else '#083524'
sq = Image.new('RGBA', (n, n), (0, 0, 0, 0)); sq.paste(im, ((n - im.width) // 2, (n - im.height) // 2))
def make(size, part, bg): # part: logotip kenglikning qancha qismini egallaydi
    o = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0)); k = round(size * part); l = sq.resize((k, k), Image.LANCZOS)
    o.alpha_composite(l, ((size - k) // 2,) * 2); return o
opaque = im.getchannel('A').getextrema()[0] > 250 # foni bor logotip chetigacha to'ladi
for s in (180, 192, 512): make(s, 1 if opaque else .74, fon).convert('RGB').save(P + f'belgi-{s}.png', optimize=True)
make(432, .72 if opaque else .52, None).save(R + 'drawable-nodpi/belgi_old.png', optimize=True)
o = make(600, .6, None)
if opaque: # foni bor logotipning burchaklari yumaloq bo'ladi
    m = Image.new('L', o.size, 0); ImageDraw.Draw(m).rounded_rectangle((120, 120, 479, 479), 80, fill=255); o.putalpha(m)
o.save(R + 'drawable-nodpi/ochilish.png', optimize=True)
for d, s in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    os.makedirs(R + 'mipmap-' + d, exist_ok=True); make(s, 1 if opaque else .74, fon).convert('RGB').save(R + f'mipmap-{d}/ic_launcher.png', optimize=True)
