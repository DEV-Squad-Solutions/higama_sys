"""List every icon used in the app and check the shipped icon font has a glyph for it.

Run from frontend/: python3 tools/icon-audit.py
Needs fontTools (pip install fonttools brotli).
"""
import glob, re, sys
from fontTools.ttLib import TTFont

NAMES = set()
for f in glob.glob('src/**/*.tsx', recursive=True) + glob.glob('src/**/*.ts', recursive=True):
    s = open(f, encoding='utf-8').read()
    for rx in (r'<I\s+n="([a-z0-9-]+)"', r'icon:\s*"([a-z0-9-]+)"', r'fa-([a-z0-9-]+)'):
        NAMES.update(re.findall(rx, s))
SKIP = {'brands', 'solid', 'ic', 'icon'}

css = open('public/fa/css/all.min.css', encoding='utf-8').read()
CMAP = {}
for m in re.finditer(r'([^{}]+)\{([^}]*)\}', css):
    sel, body = m.group(1), m.group(2)
    fa = re.search(r'--fa:\s*"([^"]*)"', body) or re.search(r'content:\s*"([^"]*)"', body)
    if not fa:
        continue
    for name in re.findall(r'\.fa-([a-z0-9-]+)', sel):
        CMAP.setdefault(name, fa.group(1))


def decode(value):
    out, i = [], 0
    while i < len(value):
        if value[i] == '\\' and i + 1 < len(value):
            m = re.match(r'\\([0-9a-fA-F]{1,6})\s?', value[i:])
            if m:
                out.append(int(m.group(1), 16))
                i += m.end()
            else:
                out.append(ord(value[i + 1]))
                i += 2
        else:
            out.append(ord(value[i]))
            i += 1
    return out


solid = TTFont('public/fa/webfonts/fa-solid-900.woff2').getBestCmap()
brands = TTFont('public/fa/webfonts/fa-brands-400.woff2').getBestCmap()

missing = []
for name in sorted(NAMES - SKIP):
    raw = CMAP.get(name)
    if raw is None:
        missing.append((name, 'no css rule'))
        continue
    pool = brands if name == 'whatsapp' else solid
    for cp in decode(raw):
        if cp not in pool:
            missing.append((name, hex(cp)))

print(f'icons used: {len(NAMES - SKIP)}')
print(f'missing glyphs: {len(missing)}')
for name, why in missing:
    print(f'  {name}: {why}')
sys.exit(1 if missing else 0)
