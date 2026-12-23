# Desenho dos rios e da água a mais em Mato Grosso do Sul, por radar de satélite (Sentinel-1), que enxerga através das nuvens.
# Fonte: GFM (Global Flood Monitoring) do Copernicus, serviço de emergência da União Europeia (CEMS), dado aberto,
# lido do catálogo público da EODC (stac.eodc.eu), sem chave.
#  - leito normal: "reference water mask" do GFM (água que existe ali normalmente, medida pelo próprio radar)
#  - água a mais: "observed flood extent" do GFM (água fora do normal), a cena mais recente de cada lugar nos últimos DIAS dias
# Saída: quadradinhos PNG em out/camadas/radar/{z}/{x}/{y}.png (z 5 a 11) e out/camadas/radar/info.json.
import json, math, os, sys, time, datetime as dt
import numpy as np, requests, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
BBOX = (-58.3, -24.2, -50.8, -17.0)  # MS com folga
DIAS = int(os.environ.get('DIAS', '12'))
ZMAX, ZMIN = 11, 5
STAC = 'https://stac.eodc.eu/api/v1/search'
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif')
os.environ.setdefault('GDAL_HTTP_MAX_RETRY', '4')
os.environ.setdefault('GDAL_HTTP_RETRY_DELAY', '2')

R = 6378137.0
ORIG = math.pi * R
def lonlat_tile(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return x, y

# grade do mosaico = pixels do nível 11 (256 px por quadradinho), cerca de 76 m
x0f, y0f = lonlat_tile(BBOX[0], BBOX[3], ZMAX)
x1f, y1f = lonlat_tile(BBOX[2], BBOX[1], ZMAX)
TX0, TY0, TX1, TY1 = int(x0f), int(y0f), int(x1f) + 1, int(y1f) + 1
W, H = (TX1 - TX0) * 256, (TY1 - TY0) * 256
PX = 2 * ORIG / (2 ** ZMAX * 256)
T = from_origin(-ORIG + TX0 * 256 * PX, ORIG - TY0 * 256 * PX, PX, PX)
print(f'mosaico {W}x{H}, {PX:.1f} m por ponto', flush=True)

def busca():
    fim = dt.datetime.utcnow()
    ini = fim - dt.timedelta(days=DIAS)
    corpo = {'collections': ['GFM'], 'bbox': list(BBOX), 'limit': 200,
             'datetime': ini.strftime('%Y-%m-%dT00:00:00Z') + '/' + fim.strftime('%Y-%m-%dT23:59:59Z')}
    itens, url = [], STAC
    for _ in range(30):
        r = requests.post(url, json=corpo, timeout=60) if corpo else requests.get(url, timeout=60)
        r.raise_for_status()
        d = r.json()
        itens += d.get('features', [])
        nxt = next((l for l in d.get('links', []) if l.get('rel') == 'next'), None)
        if not nxt: break
        if nxt.get('method', 'GET').upper() == 'POST':
            url, corpo = nxt['href'], nxt.get('body') or corpo
        else:
            url, corpo = nxt['href'], None
    return itens

def janela(bounds3857):
    a, b, c, d = bounds3857
    col0 = max(0, int((a - T.c) / PX)); col1 = min(W, int(math.ceil((c - T.c) / PX)))
    row0 = max(0, int((T.f - d) / PX)); row1 = min(H, int(math.ceil((T.f - b) / PX)))
    return col0, row0, col1, row1

def le(href, rs=Resampling.max):
    with rasterio.open(href) as src:
        from rasterio.warp import transform_bounds
        bb = transform_bounds(src.crs, 'EPSG:3857', *src.bounds, densify_pts=21)
        c0, r0, c1, r1 = janela(bb)
        if c1 <= c0 or r1 <= r0: return None
        t = from_origin(T.c + c0 * PX, T.f - r0 * PX, PX, PX)
        with WarpedVRT(src, crs='EPSG:3857', transform=t, width=c1 - c0, height=r1 - r0,
                       resampling=rs, src_nodata=255, nodata=255) as v:
            return (c0, r0, c1, r1), v.read(1)

def main():
    t0 = time.time()
    itens = busca()
    itens = [i for i in itens if 'ensemble_flood_extent' in i.get('assets', {})]
    itens.sort(key=lambda i: i['properties']['datetime'], reverse=True)  # mais novo primeiro
    print(f'{len(itens)} cenas nos últimos {DIAS} dias', flush=True)
    if not itens: sys.exit('sem cenas')
    agua = np.full((H, W), 254, np.uint8)   # 254 = ainda sem leitura; 0 seco; 1 água a mais
    ref = np.zeros((H, W), np.uint8)
    refs, datas = set(), []
    for n, it in enumerate(itens):
        href = it['assets']['ensemble_flood_extent']['href']
        try:
            r = le(href)
        except Exception as e:
            print('falhou', it['id'], e, flush=True); continue
        if r is None: continue
        (c0, r0, c1, r1), a = r
        alvo = agua[r0:r1, c0:c1]
        novo = (alvo == 254) & (a <= 1)
        if novo.any():
            alvo[novo] = a[novo]
            datas.append(it['properties']['datetime'])
        rh = it['assets'].get('reference_water_mask', {}).get('href')
        if rh and rh not in refs:
            refs.add(rh)
            try:
                rr = le(rh)
                if rr:
                    (c0, r0, c1, r1), b = rr
                    ref[r0:r1, c0:c1] |= (b == 1).astype(np.uint8)
            except Exception as e:
                print('falhou ref', rh, e, flush=True)
        if n % 10 == 0: print(f'{n + 1}/{len(itens)} cenas, {time.time() - t0:.0f} s', flush=True)
    # classes: 0 nada, 1 leito normal, 2 água a mais
    cls = np.zeros((H, W), np.uint8)
    cls[ref == 1] = 1
    cls[agua == 1] = 2
    # tira pontos soltos (ruído do radar): ponto sem nenhum vizinho com água some
    tem = (cls > 0).astype(np.uint8)
    viz = np.zeros((H, W), np.uint8)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx: viz += np.roll(np.roll(tem, dy, 0), dx, 1)
    cls[(tem == 1) & (viz == 0)] = 0
    del tem, viz
    sem = int((agua == 254).sum())
    print(f'leito {int((cls == 1).sum())} pts, água a mais {int((cls == 2).sum())} pts, sem leitura {100 * sem / agua.size:.1f}%', flush=True)
    del agua, ref
    pal = [0, 0, 0, 37, 99, 235, 34, 211, 238] + [0] * (256 * 3 - 9)
    base = os.path.join(OUT, 'camadas', 'radar')
    nt = 0
    z, img, tx0, ty0 = ZMAX, cls, TX0, TY0
    while z >= ZMIN:
        th, tw = img.shape[0] // 256, img.shape[1] // 256
        for j in range(th):
            for i in range(tw):
                q = img[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256]
                if not q.any(): continue
                d = os.path.join(base, str(z), str(tx0 + i)); os.makedirs(d, exist_ok=True)
                im = Image.fromarray(q, 'P'); im.putpalette(pal)
                im.save(os.path.join(d, f'{ty0 + j}.png'), optimize=True, transparency=bytes([0, 210, 230]))
                nt += 1
        # nível de baixo: junta 2x2 (água a mais ganha do leito, que ganha do vazio); alinha a grade em número par
        px0, py0 = tx0 % 2, ty0 % 2
        img = np.pad(img, ((py0 * 256, ((ty0 + th) % 2) * 256), (px0 * 256, ((tx0 + tw) % 2) * 256)))
        tx0, ty0 = tx0 - px0, ty0 - py0
        h2, w2 = img.shape[0] // 2, img.shape[1] // 2
        img = img[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).max(axis=(1, 3))
        img = np.pad(img, ((0, (-img.shape[0]) % 256), (0, (-img.shape[1]) % 256)))
        tx0, ty0, z = tx0 // 2, ty0 // 2, z - 1
    datas.sort()
    info = {'atualizado': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'), 'de': datas[0][:10] if datas else None,
            'ate': datas[-1][:10] if datas else None, 'cenas': len(datas), 'semLeitura': round(100 * sem / (W * H), 1),
            'bounds': list(BBOX), 'zmin': ZMIN, 'zmax': ZMAX,
            'fonte': 'Copernicus Emergency Management Service, Global Flood Monitoring (GFM), radar Sentinel-1'}
    json.dump(info, open(os.path.join(base, 'info.json'), 'w'))
    print(f'{nt} quadradinhos em {time.time() - t0:.0f} s', info, flush=True)

main()
