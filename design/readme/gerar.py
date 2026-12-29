"""Gera as artes do README em docs/readme/.

O README é uma sessão de foco: cada arte traz o letreiro com menos tempo.

    python -m venv .venv            (fora do repositório)
    pip install fonttools brotli pillow
    python design/readme/gerar.py

As artes são SVG com CSS: sem script e sem recurso externo. A fonte (Plus
Jakarta Sans, licença OFL, ao lado deste arquivo) vai embutida só com os
caracteres usados. Todo o sorteio tem semente fixa: rodar de novo dá o mesmo arquivo.
"""
import base64, io, math, random
from functools import lru_cache
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
SAIDA = RAIZ / 'docs' / 'readme'
FONTE = AQUI / 'fonte' / 'PlusJakartaSans.ttf'

SALA, APAGADA, TRILHO = '#060507', '#19161B', '#3B3740'
PRATA, CLARA, MEDIA = '#C9CCD2', '#ECEDF0', '#B4B7BF'
AMBAR, LUZ = '#FF9F1A', '#FFC870'


# ---------- letra ----------

@lru_cache
def instancia(peso):
    f = instancer.instantiateVariableFont(TTFont(FONTE, recalcTimestamp=False), {'wght': peso})
    b = io.BytesIO(); f.save(b)
    return b.getvalue()


def embutir(peso, letras):
    f = TTFont(io.BytesIO(instancia(peso)), recalcTimestamp=False)
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern']
    s = subset.Subsetter(o); s.populate(text=''.join(sorted(letras))); s.subset(f)
    f.flavor = 'woff2'; b = io.BytesIO(); f.save(b)
    dados = base64.b64encode(b.getvalue()).decode()
    return f"@font-face{{font-family:J;font-weight:{peso};font-display:swap;src:url(data:font/woff2;base64,{dados}) format('woff2')}}"


def largura(texto, tam, peso):
    return ImageFont.truetype(io.BytesIO(instancia(peso)), 200).getlength(texto) * tam / 200


# ---------- lâmpadas ----------

def n(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def pontos(ps):
    """Cada lâmpada é um traço de comprimento quase zero com ponta redonda."""
    return ''.join(f'M{n(x)} {n(y)}h.01' for x, y in ps)


def apagadas(ps, d, cor=APAGADA):
    return f'<path class="l" stroke="{cor}" stroke-width="{n(d)}" d="{pontos(ps)}"/>'


def acesas(ps, d, prata=False, halo=True, cls=''):
    """Halo, corpo e miolo mais claro: a luz da landing sem precisar de filtro."""
    if not ps:
        return ''
    corpo, miolo = (PRATA, '#fff') if prata else (AMBAR, LUZ)
    global _id
    _id += 1
    camada = lambda cor, larg, op: f'<use href="#p{_id}" stroke="{cor}" stroke-width="{n(larg)}"{op}/>'
    return (f'<g class="l {cls}"><defs><path id="p{_id}" d="{pontos(ps)}"/></defs>'
            + (camada(corpo, d * 2.3, ' opacity=".13"') if halo else '')
            + camada(corpo, d, '') + camada(miolo, d * .45, ' opacity=".75"') + '</g>')


_id = 0


BITS = {
    '0': '01110 10001 10001 10001 10001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111', '3': '11111 00010 00100 00010 00001 10001 01110',
    '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
    'L': '10000 10000 10000 10000 10000 10000 11111', 'E': '11111 10000 10000 11110 10000 10000 11111',
    'R': '11110 10001 10001 11110 10100 10010 10001', ':': '0 0 1 0 1 0 0',
}


def escrever(texto):
    """Lâmpadas (coluna, linha) de um texto em matriz 5x7."""
    ps, c = [], 0
    for ch in texto:
        linhas = BITS[ch].split()
        ps += [(c + i, l) for l, r in enumerate(linhas) for i, b in enumerate(r) if b == '1']
        c += len(linhas[0]) + 1
    return ps, c - 1


def letreiro(tempo, direita=940, topo=52, passo=9):
    """O letreiro pequeno dos diagramas, sempre no mesmo canto."""
    ps, cols = escrever(tempo)
    x0 = direita - (cols - 1) * passo
    grade = [(x0 + c * passo, topo + l * passo) for l in range(7) for c in range(cols)]
    pos = lambda q: [(x0 + c * passo, topo + l * passo) for c, l in q]
    meio = [p for p in ps if p[0] == 12]
    return (apagadas(grade, 7.2) + acesas(pos([p for p in ps if p[0] != 12]), 7.2)
            + acesas(pos(meio), 7.2, cls='pisca'))


def digitos(tempo, cols, lins, altura, larg=28, vao=2):
    """Algarismos grandes: a própria Plus Jakarta Sans, condensada e amostrada na grade de lâmpadas."""
    k = 8
    f = ImageFont.truetype(io.BytesIO(instancia(800)), 600)
    meio, topo = cols // 2, (lins - altura) // 2
    ps = [(meio + dx, lins // 2 + s * 9 + dy) for s in (-1, 1) for dx in range(-3, 4) for dy in range(-3, 4)]
    fora = 2 * larg + vao + 8
    for ch, x0 in zip(tempo.replace(':', ''), (meio - fora, meio - larg - 8, meio + 9, meio + 9 + larg + vao)):
        caixa = f.getbbox(ch)
        im = Image.new('L', (caixa[2] - caixa[0], caixa[3] - caixa[1]))
        ImageDraw.Draw(im).text((-caixa[0], -caixa[1]), ch, fill=255, font=f)
        im = im.resize((larg * k, altura * k), Image.LANCZOS).resize((larg, altura), Image.BOX)
        ps += [(x0 + c, topo + l) for l in range(altura) for c in range(larg) if im.getpixel((c, l)) > 120]
    return ps


# ---------- folha ----------

class Arte:
    def __init__(self, nome, w, h, titulo, desc, raio=26):
        self.nome, self.w, self.h, self.titulo, self.desc, self.raio = nome, w, h, titulo, desc, raio
        self.corpo, self.css, self.letras = [], [], {}
        global _id
        _id = 0

    def __iadd__(self, s):
        self.corpo.append(s); return self

    def texto(self, x, y, t, tam=28, cor=PRATA, peso=600, ancora='start', limite=None, extra=''):
        l = largura(t, tam, peso)
        x0 = x - {'start': 0, 'middle': l / 2, 'end': l}[ancora]
        borda = 0 if self.w < 1000 else 36
        assert x0 >= borda and x0 + l <= self.w - borda, f'{self.nome}: "{t}" sai da arte ({x0:.0f} a {x0 + l:.0f})'
        assert limite is None or l <= limite, f'{self.nome}: "{t}" tem {l:.0f}, cabem {limite}'
        self.letras.setdefault(peso, set()).update(t)
        esp = ' letter-spacing="-.02em"' if tam >= 34 else ''
        self += f'<text x="{n(x)}" y="{n(y)}" font-size="{tam}" font-weight="{peso}" fill="{cor}" text-anchor="{ancora}"{esp}{extra}>{t}</text>'

    def passos(self, nome, trechos, dur):
        """Quadros secos: visível só nos trechos (início, fim) em %."""
        q = ['0%{opacity:0}'] if trechos[0][0] > 0 else []
        for a, b in trechos:
            q.append(f'{a:.2f}%{{opacity:1}}')
            if b < 100:
                q.append(f'{b:.2f}%{{opacity:0}}')
        self.css.append(f'@keyframes {nome}{{{"".join(q)}}}.{nome}{{animation:{nome} {dur}s step-end infinite}}')

    def salvar(self, fundo=True):
        fontes = ''.join(embutir(p, l) for p, l in sorted(self.letras.items()))
        css = (fontes + 'text{font-family:J,ui-sans-serif,system-ui,sans-serif}.l{fill:none;stroke-linecap:round}'
               '@keyframes pisca{0%,60%{opacity:1}61%,99%{opacity:.25}}.pisca{animation:pisca 2s step-end infinite}'
               + ''.join(self.css) + '@media(prefers-reduced-motion:reduce){*{animation:none!important}}')
        s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" role="img" aria-labelledby="t d">'
             f'<title id="t">{self.titulo}</title><desc id="d">{self.desc}</desc><style>{css}</style>')
        if fundo:
            s += (f'<defs><clipPath id="sala"><rect width="{self.w}" height="{self.h}" rx="{self.raio}"/></clipPath></defs>'
                  f'<g clip-path="url(#sala)"><rect width="{self.w}" height="{self.h}" fill="{SALA}"/>{"".join(self.corpo)}</g>')
        else:
            s += ''.join(self.corpo)
        arq = SAIDA / f'{self.nome}.svg'
        arq.write_text(s + '</svg>\n', encoding='utf-8', newline='\n')
        kb = arq.stat().st_size / 1024
        assert kb <= 300, f'{arq.name} passou de 300 KB'
        print(f'{arq.name:22}{kb:7.1f} KB')


def nevoa(ident, cx, cy, r, forca):
    return (f'<defs><radialGradient id="{ident}" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="{r}">'
            f'<stop offset="0" stop-color="{AMBAR}" stop-opacity="{forca}"/><stop offset="1" stop-color="{AMBAR}" stop-opacity="0"/>'
            f'</radialGradient></defs><rect width="1000" height="1000" fill="url(#{ident})"/>')


def parede(passo, x0, y0, d, w, h, altura):
    """Parede de lâmpadas apagadas que some nas beiradas, como na landing."""
    return (f'<defs><pattern id="pa" patternUnits="userSpaceOnUse" x="{n(x0 - passo / 2)}" y="{n(y0 - passo / 2)}" width="{passo}" height="{passo}">'
            f'<circle cx="{passo / 2}" cy="{passo / 2}" r="{d / 2}" fill="#1B181D"/></pattern>'
            f'<radialGradient id="so" cx=".5" cy=".48" r=".56"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>'
            f'<mask id="be"><rect width="{w}" height="{altura}" fill="url(#so)"/></mask></defs>'
            f'<rect width="{w}" height="{altura}" fill="url(#pa)" mask="url(#be)"/>')


# ---------- 45:00 abertura ----------

P, D = 7, 5.4                       # passo e diâmetro da parede grande
COLS, LINS = 141, 57
X0, Y0 = (1000 - (COLS - 1) * P) / 2, 34


def px(ps):
    return [(X0 + c * P, Y0 + l * P) for c, l in ps]


def janela(m):
    """Lâmpadas de uma janela de app com meia largura m: moldura e um ícone de câmera genérico."""
    k = 10; t = (2 * m + 1) * k
    def desenhar(so_borda):
        im = Image.new('L', (t, t)); d = ImageDraw.Draw(im)
        e = max(1, round(m / 9)) * k
        d.rounded_rectangle((0, 0, t - 1, t - 1), radius=int(t * .22), outline=255, width=e)
        if not so_borda and m <= 8:      # pequeno: só a lente cabe
            u = 2 if m < 7 else 3
            d.ellipse(((m - u) * k, (m - u) * k, (m + u + 1) * k - 1, (m + u + 1) * k - 1), outline=255, width=k)
        elif not so_borda:
            a = t * .25
            d.rounded_rectangle((a, a, t - a, t - a), radius=int(t * .14), outline=255, width=e)
            r = t * .115
            d.ellipse((t / 2 - r, t / 2 - r, t / 2 + r, t / 2 + r), outline=255, width=max(k, int(e * .8)))
        im = im.resize((2 * m + 1, 2 * m + 1), Image.BOX)
        cx, cy = COLS // 2, LINS // 2
        return [(cx - m + c, cy - m + l) for l in range(2 * m + 1) for c in range(2 * m + 1) if im.getpixel((c, l)) > 110]
    return desenhar(False), desenhar(True)


def fundo_janela(m):
    lado = (2 * m + 1) * P
    x, y = X0 + (COLS // 2 - m - .5) * P, Y0 + (LINS // 2 - m - .5) * P
    r = lado * .22
    return (f'<rect x="{n(x)}" y="{n(y)}" width="{lado}" height="{lado}" rx="{n(r)}" fill="{SALA}"/>'
            f'<rect x="{n(x)}" y="{n(y)}" width="{lado}" height="{lado}" rx="{n(r)}" fill="url(#pa)"/>')


def abertura():
    a = Arte('abertura', 1000, 640, 'Sua mão abre o Instagram. O StayOn fecha.',
             'Letreiro de lâmpadas âmbar em 45:00. Uma janela de aplicativo em lâmpadas prateadas tenta crescer no meio e as lâmpadas âmbar a fecham.')
    dur = 11
    a += nevoa('nv', 500, 230, 560, .10)
    a += parede(P, X0, Y0, D, 1000, 640, 470)
    rnd = random.Random(45)
    grupos = [[] for _ in range(9)]
    for c, l in digitos('45:00', COLS, LINS, 46):
        g = min(8, max(0, int(abs(c - COLS / 2) / COLS * 11 + rnd.random() * 3.2)))
        grupos[g].append((c, l))
    for i, g in enumerate(grupos):
        ini = 1 + i * .95
        a.css.append(f'@keyframes a{i}{{0%,{ini:.1f}%{{opacity:0}}{ini + .5:.1f}%{{opacity:1}}{ini + 1:.1f}%{{opacity:.35}}{ini + 1.8:.1f}%,97%{{opacity:1}}100%{{opacity:0}}}}.a{i}{{animation:a{i} {dur}s linear infinite}}')
        a += acesas(px(g), D, cls=f'a{i}')
    tam = [5, 6, 8, 11, 15, 20, 24]
    t = 32.0
    for i, m in enumerate(tam):      # abre
        passo = 6 if i == 0 else 7 if i == len(tam) - 1 else 1.0
        cheia, _ = janela(m)
        a.passos(f'j{i}', [(t, t + passo)], dur)
        a += f'<g class="j{i}" opacity="0">{fundo_janela(m)}{acesas(px(cheia), D, prata=True)}</g>'
        t += passo
    for i, m in enumerate(reversed(tam)):   # o âmbar fecha
        cheia, borda = janela(m)
        dentro = [p for p in cheia if p not in set(borda)]
        passo = 2.2 if i == 0 else 1.1
        a.passos(f'f{i}', [(t, t + passo)], dur)
        a += (f'<g class="f{i}" opacity="0">{fundo_janela(m)}<g opacity=".45">{acesas(px(dentro), D, prata=True, halo=False)}</g>'
              f'{acesas(px(borda), D)}</g>')
        t += passo
    a.texto(500, 528, 'Sua mão abre o Instagram.', 66, PRATA, 700, 'middle')
    a.texto(500, 604, 'O StayOn fecha.', 66, CLARA, 700, 'middle')
    a.salvar()


# ---------- botões ----------

SETA = 'M0 -13v17M-8 -3l8 8l8 -8M-11 13h22'


def botao(nome, rotulo, principal=False, w=340, h=104, tam=32):
    a = Arte(nome, w, h, rotulo, f'Botão: {rotulo}')
    if principal:
        a += (f'<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#FFC062"/><stop offset=".46" stop-color="#FFA326"/><stop offset="1" stop-color="#F28C06"/></linearGradient></defs>'
              f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" rx="{(h - 8) / 2}" fill="url(#g)"/>')
        l = largura(rotulo, tam, 700); k = tam / 32; x = (w - l - 38 * k) / 2
        a += f'<path transform="translate({n(x + 11 * k)} {n(h / 2)}) scale({n(k)})" d="{SETA}" fill="none" stroke="#1A0F02" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
        a.texto(x + 38 * k, h / 2 + tam * .35, rotulo, tam, '#1A0F02', 700)
    else:
        a += f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" rx="{(h - 8) / 2}" fill="#1E1B21" stroke="#3B3740" stroke-width="2"/>'
        a.texto(w / 2, h / 2 + tam * .35, rotulo, tam, CLARA, 700, 'middle')
    a.salvar(fundo=False)


# ---------- 36:00 telas ----------

def telas():
    a = Arte('telas', 1000, 830, 'Três telas do StayOn', 'Celulares com as telas Bloqueio, Foco antes de começar e sessão em andamento. Letreiro em 36:00.')
    a += nevoa('nv', 500, 480, 560, .16)
    a += parede(P, X0, Y0, D, 1000, 830, 830)
    a.texto(60, 98, 'Uma sessão em três telas', 40, CLARA, 700)
    a += letreiro('36:00')
    for i, (arq, rot) in enumerate([('fone-bloqueio', 'Marque os apps'), ('fone-sessao', 'Escolha o tempo'), ('fone-foco', 'Foque')]):
        im = Image.open(RAIZ / 'landing' / 'assets' / f'{arq}.webp').convert('RGBA')
        alt = 560; larg = im.width * alt / im.height; cx = 192 + i * 308
        im = im.resize((round(larg * 1.7), round(alt * 1.7)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=84, method=6)
        a += f'<image x="{n(cx - larg / 2)}" y="152" width="{n(larg)}" height="{alt}" href="data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}"/>'
        a.texto(cx, 762, rot, 30, CLARA, 700, 'middle', 300)
        fio = [(cx - 104 + k * 16, 794) for k in range(14)]
        a += apagadas(fio, 8, TRILHO)
        a.css.append(f'@keyframes t{i}{{0%,{i * 30 + 2}%{{opacity:0}}{i * 30 + 6}%,94%{{opacity:1}}100%{{opacity:0}}}}.t{i}{{animation:t{i} 9s linear infinite}}')
        a += acesas(fio, 8, cls=f't{i}')
    a.salvar()


# ---------- 27:00 o bloqueio ----------

def reta(x0, y0, x1, y1, passo=16):
    q = round(math.hypot(x1 - x0, y1 - y0) / passo)
    return [(x0 + (x1 - x0) * i / q, y0 + (y1 - y0) * i / q) for i in range(q + 1)]


def anel(cx, cy, r, q):
    return [(cx + r * math.cos(i / q * math.tau - math.pi / 2), cy + r * math.sin(i / q * math.tau - math.pi / 2)) for i in range(q)]


def cometa(a, caminho, dur, ini, fim, d=8, prata=False, sig='c'):
    """Luz que corre pelo trilho entre ini% e fim% do ciclo."""
    pares = [caminho[i:i + 2] for i in range(0, len(caminho), 2)]
    for i, ps in enumerate(pares):
        t = ini + (fim - ini) * i / len(pares)
        a.css.append(f'@keyframes {sig}{i}{{0%,{t:.1f}%{{opacity:0}}{t + .6:.1f}%{{opacity:1}}{t + 9:.1f}%,100%{{opacity:0}}}}.{sig}{i}{{animation:{sig}{i} {dur}s linear infinite}}')
        a += f'<g opacity="0" class="{sig}{i}">{acesas(ps, d, prata=prata)}</g>'


def bloqueio():
    a = Arte('bloqueio', 1000, 960, 'Como o bloqueio decide',
             'Abriu um app, está na sua lista, a sessão ainda corre: Fechar volta para a tela inicial e avisa, Só avisar mostra o aviso e o app continua. Letreiro em 27:00.')
    dur = 9
    a.texto(60, 98, 'Um app abre durante o foco', 40, CLARA, 700)
    a += letreiro('27:00')
    y = 232
    trilho = reta(196, y, 414, y) + reta(522, y, 710, y) + reta(818, y, 946, y) + reta(946, y + 16, 946, 492) + reta(930, 492, 276, 492)
    desce = reta(276, 508, 276, 540) , reta(724, 508, 724, 540)
    a += apagadas(trilho + desce[0] + desce[1], 8, TRILHO)
    cometa(a, trilho, dur, 6, 52)
    # o app que abriu
    ic, _ = janela(5)
    q = 11
    ic = [(150 + (c - COLS // 2) * 9, y + (l - LINS // 2) * 9) for c, l in ic]
    a += acesas(ic, 6.6, prata=True)
    # as duas perguntas
    for i, cx in enumerate((468, 764)):
        an = anel(cx, y, 40, 18)
        a += apagadas(an, 8, TRILHO)
        t = (18, 33)[i]
        a.css.append(f'@keyframes g{i}{{0%,{t}%{{opacity:.3}}{t + 2}%,94%{{opacity:1}}100%{{opacity:.3}}}}.g{i}{{animation:g{i} {dur}s linear infinite}}')
        a += acesas(an, 8, cls=f'g{i}')
        a.texto(cx, y + 14, str(i + 1), 40, CLARA, 700, 'middle')
    a.texto(60, 330, 'Abriu um app', 30, CLARA, 700)
    a.texto(60, 370, 'o Android avisa', 28, MEDIA)
    a.texto(468, 330, 'Está na sua lista?', 30, CLARA, 700, 'middle')
    a.texto(468, 370, 'não: abre normal', 28, MEDIA, ancora='middle')
    a.texto(764, 330, 'O foco ainda corre?', 30, CLARA, 700, 'middle', 292)
    a.texto(764, 370, 'não: abre normal', 28, MEDIA, ancora='middle')
    a.texto(60, 458, 'Sim nas duas? Vale o que você escolheu no Perfil:', 30, PRATA)
    # os dois níveis, em lâmpadas
    p = 11; cols, lins = 37, 21
    for i, (x0, nome, l1, l2) in enumerate([(78, 'Só avisar', 'mostra um aviso e', 'o app continua aberto'), (526, 'Fechar', 'volta para a tela inicial', 'e mostra um aviso')]):
        yt = 568
        g = lambda ps: [(x0 + c * p, yt + l * p) for c, l in ps]
        a += apagadas(g([(c, l) for l in range(lins) for c in range(cols)]), 7.6)
        cam, _ = janela(6)
        cam = g([(c - COLS // 2 + 18, l - LINS // 2 + 8) for c, l in cam])
        aviso = g([(c, l) for l in (17, 18, 19) for c in range(5, 32)])
        casa = g([(4 + bx * 8 + dx, 1 + by * 5 + dy) for bx in range(4) for by in range(3) for dx in range(4) for dy in range(3)])
        a.css.append(f'@keyframes v{i}{{0%,55%{{opacity:0}}57%,94%{{opacity:1}}97%,100%{{opacity:0}}}}.v{i}{{animation:v{i} {dur}s linear infinite}}')
        if i == 0:
            a += acesas(cam, 7.6, prata=True)
        else:
            a.css.append(f'@keyframes s{{0%,54%{{opacity:1}}56%,95%{{opacity:0}}98%,100%{{opacity:1}}}}.s{{animation:s {dur}s linear infinite}}')
            a += f'<g opacity="0" class="s">{acesas(cam, 7.6, prata=True)}</g>'
            a += f'<g class="v1">{acesas(casa, 7.6, prata=True, halo=False)}</g>'
        a += f'<g class="v{i}">{acesas(aviso, 7.6)}</g>'
        a.texto(x0 - 6, 850, nome, 34, CLARA, 700)
        a.texto(x0 - 6, 890, l1, 28, MEDIA)
        a.texto(x0 - 6, 925, l2, 28, MEDIA)
    a.salvar()


# ---------- 18:00 o fim salvo ----------

def fim_salvo():
    a = Arte('fim-da-sessao', 1000, 780, 'O bloqueio vale até o horário salvo',
             'Três faixas de lâmpadas, uma coluna por minuto de uma sessão de 45. O StayOn é fechado no meio; o bloqueio segue até o fim e expira sozinho; com Forçar parada, o bloqueio apaga antes. Letreiro em 18:00.')
    dur = 12
    a.texto(60, 98, 'O fim da sessão fica salvo', 40, CLARA, 700)
    a += letreiro('18:00')
    p = 17.8; x0 = 68; total = 50; fim = 45
    linhas = [(212, 'Tela do StayOn', 'Você fecha o app ou tira dos recentes.', 15, True),
              (392, 'Bloqueio', 'Continua até o horário salvo e expira sozinho.', 45, False),
              (572, 'Bloqueio, com Forçar parada', 'O serviço desliga até você reativar a permissão.', 26, False)]
    q = []
    for c in range(fim):
        t = 4 + c / fim * 66
        q.append(f'@keyframes m{c}{{0%,{t:.1f}%{{opacity:0}}{t + 1:.1f}%,95%{{opacity:1}}99%,100%{{opacity:0}}}}.m{c}{{animation:m{c} {dur}s linear infinite}}')
    a.css += q
    for y, nome, nota, ate, prata in linhas:
        a.texto(60, y - 24, nome, 32, CLARA, 700)
        a += apagadas([(x0 + c * p, y + l * p) for c in range(total) for l in range(3)], 11.5, '#211E24')
        for c in range(ate):
            a += acesas([(x0 + c * p, y + l * p) for l in range(3)], 11.5, prata=prata, cls=f'm{c}')
        a.texto(60, y + 84, nota, 28, MEDIA)
    # a marca do horário de término
    xf = x0 + (fim - .5) * p
    a += f'<path d="M{n(xf)} 196V628" stroke="{CLARA}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>'
    a.texto(xf, 180, 'fim salvo', 28, CLARA, 700, 'middle')
    a.texto(60, 730, 'Cada coluna é um minuto de uma sessão de 45.', 28, PRATA)
    a.salvar()


# ---------- 09:00 os dados ----------

def dados():
    a = Arte('dados', 1000, 880, 'Dados cifrados, chave no cofre',
             'O que você escreve vira lâmpadas embaralhadas antes de ir para o disco. A chave fica no cofre do sistema; na web, no IndexedDB, com menos proteção. Letreiro em 09:00.')
    dur = 8
    a.texto(60, 98, 'Cifrado antes de salvar', 40, CLARA, 700)
    a += letreiro('09:00')
    p = 17; cols, lins = 21, 11; yt = 172
    esq, dir_ = 68, 932 - (cols - 1) * p
    grade = lambda x0: [(x0 + c * p, yt + l * p) for l in range(lins) for c in range(cols)]
    ps, _ = escrever('LER')
    a += apagadas(grade(esq) + grade(dir_), 11.5)
    a += acesas([(esq + (c + 2) * p, yt + (l + 2) * p) for c, l in ps], 11.5, prata=True)
    rnd = random.Random(9)
    todos = [(c, l) for l in range(lins) for c in range(cols)]
    for i in range(4):               # um nonce novo a cada gravação: o desenho nunca se repete
        s = rnd.sample(todos, 92)
        a.passos(f'n{i}', [(i * 25, (i + 1) * 25)], dur)
        a += f'<g class="n{i}" opacity="{1 if i == 0 else 0}">{acesas([(dir_ + c * p, yt + l * p) for c, l in s], 11.5)}</g>'
    seta = reta(esq + cols * p + 14, yt + 5 * p, dir_ - p - 14, yt + 5 * p, 18)
    a += apagadas(seta, 9, TRILHO)
    a.texto(60, 402, 'O que você escreve', 30, CLARA, 700)
    a.texto(932 - (cols - 1) * p - 8, 402, 'O que vai para o disco', 30, CLARA, 700)
    # as chaves sobem até a cifra
    sobe = reta(500, 556, 500, yt + 6 * p + 6, 18)
    ye = 574
    ramo_e = reta(362, ye, 482, ye, 18); ramo_d = reta(638, ye, 518, ye, 18)
    a += apagadas(sobe + ramo_e + ramo_d + [(500, ye)], 9, TRILHO)
    cometa(a, ramo_e + [(500, ye)] + sobe, dur, 5, 55, 9)
    cometa(a, seta[len(seta) // 2:], dur, 56, 64, 9, sig='e')
    # cofre do sistema: duas voltas fechadas. Na web: uma volta com falha.
    cy = ye
    for r, q in ((112, 44), (92, 36)):
        a += acesas(anel(240, cy, r, q), 9)
    a += apagadas(anel(760, cy, 112, 44), 9, TRILHO)
    a += acesas([pt for i, pt in enumerate(anel(760, cy, 112, 44)) if not 5 <= i <= 13], 9, prata=True, halo=False)
    chave = [(0, 1), (0, 2), (0, 3), (1, 0), (2, 0), (3, 0), (4, 1), (4, 2), (4, 3), (1, 4), (2, 4), (3, 4),
             (5, 2), (6, 2), (7, 2), (8, 2), (9, 2), (9, 3), (7, 3), (9, 4)]
    for cx, prata in ((240, False), (760, True)):
        a += acesas([(cx + (c - 4.5) * 12, cy + (l - 2) * 12) for c, l in chave], 8.6, prata=prata)
    a.texto(240, 742, 'No celular', 30, CLARA, 700, 'middle')
    a.texto(240, 786, 'chave no cofre do sistema', 28, MEDIA, ancora='middle', limite=400)
    a.texto(240, 822, '(Keystore ou Keychain)', 28, MEDIA, ancora='middle')
    a.texto(760, 742, 'Na web, menos proteção', 30, CLARA, 700, 'middle')
    a.texto(760, 786, 'chave no navegador,', 28, MEDIA, ancora='middle')
    a.texto(760, 822, 'sem cofre equivalente', 28, MEDIA, ancora='middle')
    a.salvar()


# ---------- 00:00 rodapé ----------

def rodape():
    a = Arte('rodape', 1000, 580, 'Agora larga o celular.', 'Letreiro em 00:00. As lâmpadas se apagam aos poucos.')
    dur = 12
    a += nevoa('nv', 500, 230, 520, .07)
    a += parede(P, X0, Y0, D, 1000, 580, 470)
    rnd = random.Random(0)
    grupos = [[] for _ in range(14)]
    for q in digitos('00:00', COLS, LINS, 46):
        grupos[rnd.randrange(14)].append(q)
    for i, g in enumerate(grupos):
        t = 26 + i * 3.4
        a.css.append(f'@keyframes z{i}{{0%{{opacity:0}}3%,{t:.1f}%{{opacity:1}}{t + .8:.1f}%{{opacity:.2}}{t + 1.5:.1f}%{{opacity:.7}}{t + 4:.1f}%,100%{{opacity:0}}}}.z{i}{{animation:z{i} {dur}s linear infinite}}')
        a += acesas(px(g), D, cls=f'z{i}')
    a.texto(500, 532, 'Agora larga o celular.', 66, CLARA, 700, 'middle')
    a.salvar()


if __name__ == '__main__':
    SAIDA.mkdir(parents=True, exist_ok=True)
    abertura()
    botao('botao-baixar', 'Baixar o APK', True)
    botao('botao-como-funciona', 'Como funciona')
    botao('botao-codigo', 'Rodar o código')
    botao('botao-seguranca', 'Segurança')
    telas(); bloqueio(); fim_salvo(); dados(); rodape()
