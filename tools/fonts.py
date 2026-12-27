"""Collect only the glyphs the game uses into one woff2 per face: python3 tools/fonts.py  (needs fonttools, brotli)
Run again after adding text; characters left out fall back to a system font."""
import glob, os, tempfile
from fontTools import subset, merge
from fontTools.ttLib import TTFont
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(root + '/src/*.js') + [root + '/index.html'])
need = {ord(c) for c in text if ord(c) >= 32} | set(range(32, 127))
os.makedirs(root + '/src/fonts', exist_ok=True)
for fam, w in (('song-myung', 400), ('gowun-batang', 400), ('gowun-batang', 700)):
    left, parts = set(need), []
    files = sorted(glob.glob(f'{root}/node_modules/@fontsource/{fam}/files/{fam}-*-{w}-normal*.woff2'), key=lambda f: (-os.path.getsize(f)))
    for f in files:
        font = TTFont(f); hit = left & set(font.getBestCmap())
        if not hit: continue
        left -= hit
        o = subset.Options(layout_features=[], hinting=False, drop_tables=['GSUB', 'GPOS', 'GDEF', 'vhea', 'vmtx', 'VORG', 'BASE'], notdef_outline=True)
        s = subset.Subsetter(o); s.populate(unicodes=hit); s.subset(font); font.flavor = None
        p = tempfile.mktemp('.ttf'); font.save(p); parts.append(p)
    out = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    out.flavor = 'woff2'; p = f'{root}/src/fonts/{fam}-{w}.woff2'; out.save(p)
    print(fam, w, len(parts), 'parts', os.path.getsize(p), 'missing', ''.join(map(chr, sorted(left))))
