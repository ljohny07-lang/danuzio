# Desenho dos rios e da água a mais em Mato Grosso do Sul, por radar de satélite (Sentinel-1), que enxerga através das nuvens.
# Fonte: GFM (Global Flood Monitoring) do Copernicus, serviço de emergência da União Europeia (CEMS), dado aberto,
# lido do catálogo público da EODC (stac.eodc.eu), sem chave.
#  - só a água da cheia: "observed flood extent" do GFM (água fora do leito normal), a cena mais recente de cada lugar
#    nos últimos DIAS dias, numa cor só (a equipe quer só os rios principais, como no mapa do Cheias MS)
#  - limpeza: some o que não estiver ligado a um rio principal (rios do OpenStreetMap, ODbL, com folga de RIO_KM)
#    e as manchas pequenas (menos de MIN_PTS pontos juntos)
# Saída: quadradinhos PNG em out/camadas/radar/{z}/{x}/{y}.png (z 5 a 11 do mosaico de 76 m; 12 e 13 relidos na
# resolução original, só perto da água que ficou) e out/camadas/radar/info.json;
# com PREVIA=arquivo.jpg, também uma imagem do estado sobre o satélite (só para conferência, fora do site).
import json, math, os, sys, time, datetime as dt
import numpy as np, requests, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
BBOX = (-58.3, -24.2, -50.8, -17.0)  # MS com folga
DIAS = int(os.environ.get('DIAS', '12'))
RIO_KM = float(os.environ.get('RIO_KM', '4'))
MIN_PTS = int(os.environ.get('MIN_PTS', '30'))
ZFINO = 13  # de perto: resolução original do GFM (20 m) em quadradinhos de nível 12 e 13 (cerca de 19 m)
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

RIOS_OK = False
def rios_osm():
    # linhas dos rios (waterway=river) do OpenStreetMap dentro da caixa; desenhadas no mosaico com folga de RIO_KM
    from PIL import ImageDraw
    q = f'[out:json][timeout:120];way["waterway"="river"]["name"]({BBOX[1]},{BBOX[0]},{BBOX[3]},{BBOX[2]});out geom qt;'
    for url in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
        try:
            r = requests.post(url, data={'data': q}, timeout=180, headers={'User-Agent': 'danuzio-mapa/1.0'})
            r.raise_for_status(); els = r.json().get('elements', []); break
        except Exception as e:
            print('overpass falhou', url, e, flush=True); els = None
    if not els: return None
    im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
    lw = max(3, int(2 * RIO_KM * 1000 / PX))
    def pt(lon, lat):
        x, y = lonlat_tile(lon, lat, ZMAX)
        return ((x - TX0) * 256, (y - TY0) * 256)
    for e in els:
        g = e.get('geometry') or []
        if len(g) > 1: dr.line([pt(p['lon'], p['lat']) for p in g], fill=1, width=lw)
    print(f'{len(els)} trechos de rio do OSM', flush=True)
    return np.asarray(im, dtype=np.uint8)

def limpa(cls):
    global RIOS_OK
    from scipy import ndimage
    # junta pedaços próximos do mesmo rio (fecha falhas de até ~2 pontos) para contar o tamanho da mancha
    perto = ndimage.binary_dilation(cls, iterations=3)
    lab, n = ndimage.label(perto, structure=np.ones((3, 3)))
    if n == 0: return cls
    tam = ndimage.sum(cls, lab, index=np.arange(1, n + 1))
    ok = np.zeros(n + 1, bool); ok[1:] = tam >= MIN_PTS
    rio = rios_osm()
    if rio is not None:
        RIOS_OK = True
        toca = ndimage.maximum(rio, lab, index=np.arange(1, n + 1))
        ok[1:] &= toca > 0
        cls = cls & rio   # dentro da folga do rio
    out = (ok[lab] & (cls == 1)).astype(np.uint8)
    print(f'{n} manchas, ficam {int(ok.sum())}', flush=True)
    return out

def previa(base, arq):
    # estado inteiro sobre a foto de satélite da NASA (Blue Marble, domínio público), nível 8
    z = 8
    a = lonlat_tile(BBOX[0], BBOX[3], z); b = lonlat_tile(BBOX[2], BBOX[1], z)
    x0, y0, x1, y1 = int(a[0]), int(a[1]), int(b[0]) + 1, int(b[1]) + 1
    img = Image.new('RGB', ((x1 - x0) * 256, (y1 - y0) * 256), (30, 30, 30))
    for x in range(x0, x1):
        for y in range(y0, y1):
            try:
                r = requests.get(f'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg', timeout=30)
                if r.ok:
                    import io; img.paste(Image.open(io.BytesIO(r.content)).convert('RGB'), ((x - x0) * 256, (y - y0) * 256))
            except Exception: pass
            f = os.path.join(base, str(z), str(x), f'{y}.png')
            if os.path.exists(f):
                t = Image.open(f).convert('RGBA'); img.paste(t, ((x - x0) * 256, (y - y0) * 256), t)
    c0 = (a[0] - x0) * 256; r0 = (a[1] - y0) * 256; c1 = (b[0] - x0) * 256; r1 = (b[1] - y0) * 256
    img = img.crop((int(c0), int(r0), int(c1), int(r1)))
    img.save(arq, quality=90); print('prévia salva', arq, img.size, flush=True)

def fino(keep, itens, base, pal):
    # relê a água em 20 m só nos quadradinhos de nível 11 que têm água limpa, cena mais nova primeiro
    from concurrent.futures import ThreadPoolExecutor
    from scipy import ndimage
    from rasterio.warp import transform_bounds
    margem = ndimage.binary_dilation(keep, iterations=1)
    px = PX / 4
    caixas = []
    for it in itens:
        b = transform_bounds('EPSG:4326', 'EPSG:3857', *it['bbox'], densify_pts=11)
        caixas.append((b, it['assets']['ensemble_flood_extent']['href']))
    lista = [(j, i) for j in range(H // 256) for i in range(W // 256) if keep[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256].any()]
    def faz(ji):
        j, i = ji
        x0 = T.c + i * 256 * PX; y1 = T.f - j * 256 * PX; x1 = x0 + 256 * PX; y0 = y1 - 256 * PX
        t = from_origin(x0, y1, px, px)
        arr = np.full((1024, 1024), 254, np.uint8)
        for (a, b, c, d), href in caixas:
            if c <= x0 or a >= x1 or d <= y0 or b >= y1: continue
            try:
                with rasterio.open(href) as src, WarpedVRT(src, crs='EPSG:3857', transform=t, width=1024, height=1024,
                                                           resampling=Resampling.nearest, src_nodata=255, nodata=255) as v:
                    q = v.read(1)
            except Exception as e:
                print('falhou fino', href[-40:], e, flush=True); continue
            novo = (arr == 254) & (q <= 1)
            arr[novo] = q[novo]
            if not (arr == 254).any(): break
        m = np.repeat(np.repeat(margem[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256], 4, 0), 4, 1)
        out = ((arr == 1) & m).astype(np.uint8)
        # tira pontos soltos de 1 ponto (ruído) na resolução fina
        viz = ndimage.convolve(out, np.ones((3, 3), np.uint8), mode='constant') - out
        out[(out == 1) & (viz == 0)] = 0
        n = 0
        gx, gy = TX0 + i, TY0 + j
        for zz, f, img in ((13, 4, out), (12, 2, out.reshape(512, 2, 512, 2).max(axis=(1, 3)))):
            for jj in range(f):
                for ii in range(f):
                    q = img[jj * 256:(jj + 1) * 256, ii * 256:(ii + 1) * 256]
                    if not q.any(): continue
                    dd = os.path.join(base, str(zz), str(gx * f + ii)); os.makedirs(dd, exist_ok=True)
                    im = Image.fromarray(q, 'P'); im.putpalette(pal)
                    im.save(os.path.join(dd, f'{gy * f + jj}.png'), optimize=True, transparency=bytes([0, 255])); n += 1
        return n
    t0 = time.time(); nt = 0
    with ThreadPoolExecutor(12) as ex:
        for k, n in enumerate(ex.map(faz, lista)):
            nt += n
            if k % 50 == 0: print(f'fino {k + 1}/{len(lista)}, {time.time() - t0:.0f} s', flush=True)
    print(f'fino: {nt} quadradinhos de nível 12 e 13 em {time.time() - t0:.0f} s', flush=True)
    return nt

LUGARES = [('fatima-do-sul', -54.51, -22.38), ('porto-murtinho', -57.88, -21.70)]
def antes_depois(base, pasta):
    # antes (nível 11, 76 m, aumentado) e depois (nível 13, 20 m), sobre a foto da Esri (World Imagery), só para conferência
    import io
    from PIL import ImageDraw
    for nome, lon, lat in LUGARES:
        z = 13; cx, cy = lonlat_tile(lon, lat, z)
        x0, y0 = int(cx) - 2, int(cy) - 2
        fundo = Image.new('RGB', (1280, 1280), (30, 30, 30))
        dep = Image.new('RGBA', (1280, 1280), (0, 0, 0, 0)); ant = Image.new('RGBA', (1280, 1280), (0, 0, 0, 0))
        for x in range(x0, x0 + 5):
            for y in range(y0, y0 + 5):
                try:
                    r = requests.get(f'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', timeout=30)
                    if r.ok: fundo.paste(Image.open(io.BytesIO(r.content)).convert('RGB'), ((x - x0) * 256, (y - y0) * 256))
                except Exception: pass
                f = os.path.join(base, '13', str(x), f'{y}.png')
                if os.path.exists(f): dep.paste(Image.open(f).convert('RGBA'), ((x - x0) * 256, (y - y0) * 256))
                f = os.path.join(base, '11', str(x // 4), f'{y // 4}.png')
                if os.path.exists(f):
                    t = Image.open(f).convert('RGBA'); ox, oy = (x % 4) * 64, (y % 4) * 64
                    ant.paste(t.crop((ox, oy, ox + 64, oy + 64)).resize((256, 256), Image.NEAREST), ((x - x0) * 256, (y - y0) * 256))
        quadros = []
        for rot, cam in (('Antes (76 m)', ant), ('Depois (20 m)', dep)):
            q = fundo.copy(); q.paste(cam, (0, 0), cam); q = q.crop((128, 128, 1152, 1152)).resize((768, 768), Image.LANCZOS)
            ImageDraw.Draw(q).rectangle((0, 0, 230, 34), fill=(0, 0, 0)); ImageDraw.Draw(q).text((10, 10), rot, fill=(255, 255, 255))
            quadros.append(q)
        lado = Image.new('RGB', (1544, 768), (255, 255, 255)); lado.paste(quadros[0], (0, 0)); lado.paste(quadros[1], (776, 0))
        lado.save(os.path.join(pasta, f'{nome}.jpg'), quality=88); print('antes e depois', nome, flush=True)

def main():
    t0 = time.time()
    itens = busca()
    itens = [i for i in itens if 'ensemble_flood_extent' in i.get('assets', {})]
    itens.sort(key=lambda i: i['properties']['datetime'], reverse=True)  # mais novo primeiro
    print(f'{len(itens)} cenas nos últimos {DIAS} dias', flush=True)
    if not itens: sys.exit('sem cenas')
    agua = np.full((H, W), 254, np.uint8)   # 254 = ainda sem leitura; 0 seco; 1 água a mais
    datas = []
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
        if n % 10 == 0: print(f'{n + 1}/{len(itens)} cenas, {time.time() - t0:.0f} s', flush=True)
    cls = (agua == 1).astype(np.uint8)
    print(f'água da cheia bruta: {int(cls.sum())} pts', flush=True)
    cls = limpa(cls)
    sem = int((agua == 254).sum())
    print(f'água da cheia limpa: {int(cls.sum())} pts, sem leitura {100 * sem / agua.size:.1f}%', flush=True)
    del agua
    pal = [0, 0, 0, 24, 226, 245] + [0] * (256 * 3 - 6)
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
                im.save(os.path.join(d, f'{ty0 + j}.png'), optimize=True, transparency=bytes([0, 255]))
                nt += 1
        # nível de baixo: junta 2x2 (água a mais ganha do leito, que ganha do vazio); alinha a grade em número par
        px0, py0 = tx0 % 2, ty0 % 2
        img = np.pad(img, ((py0 * 256, ((ty0 + th) % 2) * 256), (px0 * 256, ((tx0 + tw) % 2) * 256)))
        tx0, ty0 = tx0 - px0, ty0 - py0
        h2, w2 = img.shape[0] // 2, img.shape[1] // 2
        img = img[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).max(axis=(1, 3))
        img = np.pad(img, ((0, (-img.shape[0]) % 256), (0, (-img.shape[1]) % 256)))
        tx0, ty0, z = tx0 // 2, ty0 // 2, z - 1
    nt += fino(cls, itens, base, pal)
    datas.sort()
    info = {'atualizado': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'), 'de': datas[0][:10] if datas else None,
            'ate': datas[-1][:10] if datas else None, 'cenas': len(datas), 'semLeitura': round(100 * sem / (W * H), 1),
            'bounds': list(BBOX), 'zmin': ZMIN, 'zmax': ZFINO, 'rios': RIOS_OK,
            'fonte': 'Copernicus Emergency Management Service, Global Flood Monitoring (GFM), radar Sentinel-1'}
    json.dump(info, open(os.path.join(base, 'info.json'), 'w'))
    print(f'{nt} quadradinhos em {time.time() - t0:.0f} s', info, flush=True)
    if os.environ.get('PREVIA'):
        previa(base, os.environ['PREVIA'])
        antes_depois(base, os.path.dirname(os.environ['PREVIA']))

main()
