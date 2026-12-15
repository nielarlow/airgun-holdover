import sys, os, json, re, fitz
import xml.etree.ElementTree as ET
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
picks = {'dove': ('dove', False), 'pigeon': ('pigeon_c', False), 'mynah': ('mynah_a', False), 'starling': ('starling_a', False),
         'sparrow': ('sparrow_a', False), 'hare': ('hare_a', False), 'rabbit': ('rabbit_b', True), 'rat': ('rat_b', False),
         'squirrel': ('squirrel_b', False), 'vervet': ('vervet', False)}
NS = '{http://www.w3.org/2000/svg}'
ALLOWED = {'g': {'transform'}, 'path': {'d', 'transform', 'fill-rule'}}
def clean(el):
    tag = el.tag.replace(NS, '')
    if tag not in ALLOWED: return ''
    attrs = ''.join(f' {k}="{v}"' for k, v in el.attrib.items() if k in ALLOWED[tag] and not re.search(r'[<>"]', v))
    if tag == 'path':
        return f'<path{attrs}/>'
    inner = ''.join(clean(c) for c in el)
    return f'<g{attrs}>{inner}</g>' if inner else ''
res = {}
for key, (fname, mirror) in picks.items():
    root = ET.parse(os.path.join(src, fname + '.svg')).getroot()
    vb = root.get('viewBox')
    if not vb:
        vb = f"0 0 {re.sub('[a-z]', '', root.get('width'))} {re.sub('[a-z]', '', root.get('height'))}"
    x0, y0, w, h = [float(v) for v in vb.replace(',', ' ').split()]
    inner = ''.join(clean(c) for c in root)
    if mirror:
        inner = f'<g transform="translate({2 * x0 + w} 0) scale(-1 1)">{inner}</g>'
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {w} {h}" width="{w}" height="{h}"><g fill="#000">{inner}</g></svg>'
    # tight ink bbox from a render
    scale = 1000 / max(w, h)
    doc = fitz.open(stream=svg.encode(), filetype='svg')
    pix = doc[0].get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    W, H = pix.width, pix.height; s = pix.samples; n = pix.n
    xs, ys = [], []
    for yy in range(0, H, 2):
        row = yy * W * n
        for xx in range(0, W, 2):
            if s[row + xx * n] < 128: xs.append(xx); ys.append(yy)
    bx0, bx1, by0, by1 = min(xs) / scale + x0, max(xs) / scale + x0, min(ys) / scale + y0, max(ys) / scale + y0
    res[key] = {'src': fname, 'mirror': mirror, 'viewBox': [x0, y0, w, h], 'bbox': [round(bx0, 2), round(by0, 2), round(bx1, 2), round(by1, 2)], 'inner': inner}
    # grid render over bbox: 10x10 with labels
    bw, bh = bx1 - bx0, by1 - by0
    grid = []
    for i in range(11):
        gx = bx0 + bw * i / 10; gy = by0 + bh * i / 10
        col = '#e33' if i % 5 == 0 else '#39f'
        grid.append(f'<line x1="{gx}" y1="{by0}" x2="{gx}" y2="{by1}" stroke="{col}" stroke-width="{max(w,h)/700}"/>')
        grid.append(f'<line x1="{bx0}" y1="{gy}" x2="{bx1}" y2="{gy}" stroke="{col}" stroke-width="{max(w,h)/700}"/>')
    gsvg = svg.replace('<g fill="#000">', '<g fill="#888">').replace('</svg>', ''.join(grid) + '</svg>')
    d2 = fitz.open(stream=gsvg.encode(), filetype='svg')
    d2[0].get_pixmap(matrix=fitz.Matrix(700 / max(w, h), 700 / max(w, h)), alpha=False).save(os.path.join(out, key + '_grid.png'))
    print(key, 'bbox', res[key]['bbox'], 'aspect', round(bw / bh, 3), 'inner', len(inner))
json.dump(res, open(os.path.join(out, 'silhouettes.json'), 'w'))
