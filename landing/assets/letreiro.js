/* O letreiro da landing: 13.824 luzes que mudam de forma a cada cena. WebGL2 puro, sem biblioteca.
   criarLetreiro(canvas) devolve { COLS, ROWS, quadro, painel, animar, onda, medir } ou null sem WebGL2. */
window.criarLetreiro = function (canvas) {
  'use strict';
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const N = 13824, FORMAS = ['painel', 'mesa', 'tunel', 'mostrador', 'bokeh', 'barras', 'fitas'];
  const FLUTUA = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  const VERTICE = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2DArray;
  uniform sampler2DArray uPos, uAtr; uniform sampler2D uPainel;
  uniform int uA, uB, uCols;
  uniform float uK, uTempo, uAsp, uF, uDist, uAlt, uBaixo, uEspelho, uPiso, uLigado, uArco, uBarra, uBrilho, uTam, uGiro;
  uniform mat3 uR; uniform vec3 uAlvo, uDesv; uniform vec4 uRato, uOndas[6];
  out vec3 vCor; out float vLuz, vSprite, vMacio, vAlfa; flat out int vModo;
  const vec3 AMBAR = vec3(1., .6235, .1020), PRATA = vec3(.788, .80, .8235);
  float ruido(float i) { return fract(sin(i * 12.9898) * 43758.5453); }

  // tipo: 0 fixa, 1 painel, 2 mostrador, 3 barra, 4 túnel, 6 chão, 7 bokeh
  void acender(int forma, ivec2 ij, float sorte, inout vec4 p, vec4 a, out float luz, out float cor, out float raio) {
    int tipo = int(a.z + .5); luz = p.w; cor = a.x; raio = a.y;
    if (tipo == 1) {
      vec2 t = texelFetch(uPainel, ij, 0).rg; luz = t.r; cor = mix(1., t.g, smoothstep(.02, .16, t.r));   // apagada, ela só pode reagir ao mouse em âmbar
    } else if (tipo == 2) {
      luz = smoothstep(p.w + .012, p.w - .002, uArco) > .5 ? .0 : 1.;
      luz *= .82 + .18 * sin(uTempo * 1.7 + sorte * 40.);
      luz += .9 * exp(-pow((uArco - p.w) * 60., 2.));
    } else if (tipo == 3) {
      float dentro = step(p.w, uBarra); luz = dentro * (.8 + .2 * sorte); raio *= dentro;   // o que falta para o topo não aparece
    } else if (tipo == 4) {
      float corre = fract(p.w * 2.2 + uTempo * .22), feixe = smoothstep(.80, 1., corre) * step(corre, .999);
      luz = .16 + .34 * step(.72, sorte) + feixe * 1.1; cor = clamp(feixe * 1.4, 0., 1.);
      float g = uGiro * (1. + p.w * .6), s = sin(g), c = cos(g); p.xy = mat2(c, s, -s, c) * p.xy;
    } else if (tipo == 6) {
      float h = 0.;
      for (int i = 0; i < 6; i++) { float t = uTempo - uOndas[i].z; if (t < 0. || t > 5. || uOndas[i].w == 0.) continue; float r = distance(p.xz, uOndas[i].xy) - t * 1.35 - .3; h += uOndas[i].w * exp(-t * .85) * exp(-r * r * (r > 0. ? 60. : 16.)); }
      p.y += h * .13; luz = p.w + h; raio *= 1. + h * .5; cor = clamp(.35 + h * 3., 0., 1.);
    } else if (tipo == 7) {
      luz *= mix(.04, 1., smoothstep(-.7, 1.1, p.x / uAsp)); p.y += .05 * sin(uTempo * .25 + sorte * 30.); p.x += .04 * sin(uTempo * .19 + sorte * 50.);
    }
  }

  // A parede não tem beirada: perto do fim dela as luzes apagadas vão sumindo no escuro. As acesas ficam.
  float beira(int forma, ivec2 ij) {
    if (forma != 0) return 1.;
    vec2 g = (vec2(ij) + .5) / vec2(float(uCols), 13824. / float(uCols)), b = min(g, 1. - g);
    return smoothstep(0., .42, b.y) * smoothstep(0., .22, b.x);
  }

  void main() {
    int i = gl_VertexID; ivec2 ij = ivec2(i % uCols, i / uCols);
    float sorte = ruido(float(i)), outra = ruido(float(i) + 71.3);
    vec4 pa = texelFetch(uPos, ivec3(ij, uA), 0), aa = texelFetch(uAtr, ivec3(ij, uA), 0);
    float la, ca, ra; acender(uA, ij, sorte, pa, aa, la, ca, ra);
    vec3 p = pa.xyz; float luz = la, cor = ca, raio = ra; vModo = int(aa.z + .5);
    float some = beira(uA, ij);
    if (uK > 0.) {
      vec4 pb = texelFetch(uPos, ivec3(ij, uB), 0), ab = texelFetch(uAtr, ivec3(ij, uB), 0);
      float lb, cb, rb; acender(uB, ij, sorte, pb, ab, lb, cb, rb);
      float atraso = ab.w * .6 + sorte * .4;
      float k = clamp(uK * 1.75 - atraso * .75, 0., 1.); k = k * k * k * (k * (k * 6. - 15.) + 10.);
      float arco = sin(3.14159 * k), g = outra * 6.2832;
      p = mix(pa.xyz, pb.xyz, k) + arco * vec3(cos(g), sin(g * 1.7), sin(g)) * (.10 + .22 * sorte);
      luz = mix(la, lb, k) + arco * .12 * step(.7, sorte); cor = mix(ca, cb, k); raio = mix(ra, rb, k); some = mix(some, beira(uB, ij), k);
      if (k > .5) vModo = int(ab.z + .5);
    }
    float liga = 1.;
    if (uLigado < 1.) { liga = smoothstep(0., .12, uLigado * 1.5 - length(p.xy / vec2(uAsp, 1.)) * .55 - sorte * .28); luz *= liga * (1. + .8 * smoothstep(1., .0, abs(uLigado * 1.5 - length(p.xy / vec2(uAsp, 1.)) * .55 - sorte * .28 - .1) * 9.)); }
    if (uEspelho > 0.) p.y = 2. * uPiso - p.y;
    vec3 v = uR * (p - uAlvo) + uDesv; float d = uDist - v.z;
    vec2 tela = v.xy * uF / d;
    float perto = 0.;
    if (uRato.z > 0. && vModo != 7 && vModo != 2) { vec2 q = tela - uRato.xy; perto = uRato.z * exp(-dot(q, q) * 26.); tela += q * perto * .10; luz += perto * .26; raio *= 1. + perto * .35; }
    luz = clamp(luz, 0., 1.6);
    float px = raio * uTam * uF / d * uAlt * .5;
    vAlfa = liga * smoothstep(.12, .7, d) * uBrilho * mix(some, 1., smoothstep(.03, .30, luz));
    if (vModo == 4) vAlfa *= smoothstep(11., 3., d);
    if (vModo == 6) vAlfa *= smoothstep(9.5, 4., d) ;
    if (uEspelho > 0.) vAlfa *= uEspelho * exp(-abs(p.y - uPiso) * 2.2);
    if (vModo == 7) { vSprite = 1.12; vAlfa *= luz * .55; }
    else vSprite = luz > .03 ? 2.7 : 1.2;
    float piso = uBaixo > 0. ? .8 : .55; if (px < piso) { vAlfa *= px * px / (piso * piso); px = piso; }
    if (d < .12 || raio <= 0. || vAlfa <= .002 || (uBaixo > 0. && luz < .05) || abs(tela.x) > uAsp * 1.3 || abs(tela.y) > 1.3) { gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 1.; return; }
    vMacio = .75 / px; vLuz = luz; vCor = mix(PRATA, AMBAR, cor);
    gl_Position = vec4(tela.x / uAsp, tela.y, 0., 1.); gl_PointSize = min(1024., 2. * px * vSprite);
  }`;

  const PONTO = `#version 300 es
  precision highp float;
  in vec3 vCor; in float vLuz, vSprite, vMacio, vAlfa; flat in int vModo; uniform float uBaixo; out vec4 cor;
  void main() {
    vec2 q = (gl_PointCoord - .5) * 2. * vSprite; float r = length(q);
    float nuc = 1. - smoothstep(1. - vMacio, 1. + vMacio, r);
    if (vModo == 7) { float aro = smoothstep(.55, .97, r); cor = vec4(vCor * nuc * (.5 + .5 * aro) * vAlfa, 0.); return; }
    if (uBaixo > 0.) { cor = vec4(vCor * nuc * min(vLuz, 1.3) * vAlfa, 1.); return; }
    vec3 lente = vec3(.017, .015, .018) + vec3(.020, .018, .021) * smoothstep(.75, 0., length(q + vec2(.32, .36)));
    vec3 acesa = mix(vCor * .82, mix(vCor, vec3(1., .97, .9), .45), smoothstep(.95, .1, r));
    vec3 c = mix(lente, acesa * max(1., vLuz * .9), min(vLuz, 1.)) * nuc;
    float halo = min(vLuz, 1.3) * pow(max(0., 1. - r / vSprite), 2.6) * .34 * (1. - nuc);
    cor = vec4((c + vCor * halo) * vAlfa, nuc * vAlfa);
  }`;

  const TELA = `#version 300 es
  out vec2 vUv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const BORRAR = `#version 300 es
  precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso; out vec4 cor;
  void main() { vec3 c = texture(uTex, vUv).rgb * .2270; c += (texture(uTex, vUv + uPasso * 1.3846).rgb + texture(uTex, vUv - uPasso * 1.3846).rgb) * .3162; c += (texture(uTex, vUv + uPasso * 3.2308).rgb + texture(uTex, vUv - uPasso * 3.2308).rgb) * .0703; cor = vec4(c, 1.); }`;
  // Névoa: duas luzes de estúdio atravessando fumaça. É o que dá volume ao escuro.
  const NEVOA = `#version 300 es
  precision highp float; in vec2 vUv; uniform float uAsp, uTempo; uniform vec4 uAmbar, uPrata; out vec4 cor;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fumo(vec2 p) { return n(p) * .55 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .17; }
  float luz(vec2 p, vec4 l) { vec2 d = p - l.xy; return l.w * exp(-dot(d, d) / (l.z * l.z)); }
  void main() {
    vec2 p = (vUv * 2. - 1.) * vec2(uAsp, 1.);
    float f = .45 + 1.1 * fumo(p * 1.1 + vec2(uTempo * .035, -uTempo * .02));
    vec3 c = vec3(.0216, .0190, .0240) + vec3(1., .56, .10) * luz(p, uAmbar) * f + vec3(.72, .75, .82) * luz(p, uPrata) * f;
    cor = vec4(c, 1.);
  }`;
  const COMPOR = `#version 300 es
  precision highp float; in vec2 vUv; uniform sampler2D uNevoa, uPerto, uLonge; uniform float uGlow, uTempo; out vec4 cor;
  float h(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main() {
    vec3 c = texture(uNevoa, vUv).rgb + (texture(uPerto, vUv).rgb * .55 + texture(uLonge, vUv).rgb * 1.15) * uGlow;
    c += (h(gl_FragCoord.xy + fract(uTempo) * 61.) - .5) / 110.;
    cor = vec4(c, 1.);
  }`;

  function compilar(tipo, fonte) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function programa(v, f) {
    const p = gl.createProgram();
    gl.attachShader(p, compilar(gl.VERTEX_SHADER, v)); gl.attachShader(p, compilar(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const nome = gl.getActiveUniform(p, i).name; u[nome.replace('[0]', '')] = gl.getUniformLocation(p, nome); }
    return { p: p, u: u };
  }

  /* ---------- as formas: onde cada luz mora em cada cena ---------- */

  let COLS = 192, ROWS = 72, asp = 1.6;
  const sorte = function (i) { const x = Math.sin(i * 78.233 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const acaso = Float32Array.from({ length: N }, function (_, i) { return sorte(i + 5e4); });
  const MINUTOS = [45, 60, 0, 45, 25, 60, 70];   // a semana de exemplo, a mesma da tela Seus números

  function forma(nome) {
    const P = new Float32Array(N * 4), A = new Float32Array(N * 4);
    const por = function (i, x, y, z, w, cor, raio, tipo, atraso) { P.set([x, y, z, w], i * 4); A.set([cor, raio, tipo, atraso], i * 4); };
    let i = 0;
    if (nome === 'painel') {
      const p = 2.06 * asp / COLS;
      for (let l = 0; l < ROWS; l++) for (let c = 0; c < COLS; c++, i++) {
        const x = (c - (COLS - 1) / 2) * p, y = ((ROWS - 1) / 2 - l) * p;
        por(i, x, y, .085 * x * x, 0, 1, p * .37, 1, Math.min(1, Math.hypot(x / asp, y)));
      }
    } else if (nome === 'mesa') {
      const passo = .0545;
      for (let j = 0; i < N; j++) {
        const r = .16 + j * passo, q = Math.round(2 * Math.PI * r / passo);
        for (let k = 0; k < q && i < N; k++, i++) { const t = k / q * 2 * Math.PI + j * .5; por(i, Math.cos(t) * r, 0, Math.sin(t) * r, .02 + .05 * sorte(i), .35, .0115, 6, Math.min(1, r / 3.6)); }
      }
    } else if (nome === 'tunel') {
      const V = 144, aneis = N / V;
      for (let j = 0; j < aneis; j++) for (let k = 0; k < V; k++, i++) {
        const t = (k + (j % 2) * .5) / V * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = 2 / 2.7;
        const frente = j < 11, m = frente ? 1 + (10 - j) * .042 : 1, z = frente ? 0 : -(j - 10) * .115;
        por(i, Math.sign(c) * Math.pow(Math.abs(c), e) * .40 * m, Math.sign(s) * Math.pow(Math.abs(s), e) * .60 * m, z, -z / 9.8, 0, .0105, 4, sorte(i));
      }
    } else if (nome === 'mostrador') {
      for (let j = 0; j < 30; j++) for (let k = 0; k < 240; k++, i++) { const t = Math.PI / 2 - (k + .5) / 240 * 2 * Math.PI, r = .60 + j * .0125; por(i, Math.cos(t) * r, Math.sin(t) * r, 0, (k + .5) / 240, 1, .0046, 2, k / 240); }
      for (let j = 0; j < 14; j++) for (let k = 0; k < 240; k++, i++) { const t = Math.PI / 2 - (k + .5) / 240 * 2 * Math.PI, r = 1.03 + j * .0125; por(i, Math.cos(t) * r, Math.sin(t) * r, 0, 1 + (k + .5) / 240, 1, .0046, 2, k / 240); }
      while (i < N) { const t = i * 2.39996, r = 1.5 + 2.6 * sorte(i); por(i, Math.cos(t) * r, Math.sin(t) * r, -2.4 * sorte(i + 9), .04 + .10 * sorte(i + 5), 0, .003, 0, sorte(i)); i++; }
    } else if (nome === 'bokeh') {
      for (; i < N; i++) {
        const grande = i % 54 === 0, a = sorte(i), b = sorte(i + 1e4), c = sorte(i + 2e4);
        por(i, (a * 2 - 1) * asp * 2.5, (b * 2 - 1) * 1.9, -1.2 - 3.4 * c, grande ? .25 + .75 * a : .1, sorte(i + 3e4) > .42 ? 1 : 0, grande ? .05 + .15 * b * b : .0022, grande ? 7 : 0, a);
      }
    } else if (nome === 'barras') {
      const L = 10, volta = [];
      for (let k = 0; k < L - 1; k++) volta.push([k, 0], [L - 1, k], [L - 1 - k, L - 1], [0, L - 1 - k]);
      const p = .0225, NIV = 54;
      for (let b = 0; b < 7; b++) for (let n = 0; n < NIV; n++) for (const v of volta) {
        const h = MINUTOS[b] / 70, w = n === 0 ? 0 : h ? (n / (NIV - 1)) / h : 9;
        por(i++, (b - 3) * .40 + (v[0] - (L - 1) / 2) * p, n * p, (v[1] - (L - 1) / 2) * p, w, b === 6 ? 1 : 0, p * .36, 3, b / 7 * .7 + n / NIV * .3);
      }
      for (; i < N; i++) { const a = sorte(i), r = 1.6 + 2 * sorte(i + 7); por(i, Math.cos(a * 6.283) * r * 1.4, 0, Math.sin(a * 6.283) * r, .06, 0, .006, 0, a); }
    } else if (nome === 'fitas') {
      // Um anel de estádio visto de dentro: no meio ele está longe, nas pontas passa rente a você.
      const R = Math.max(asp, .9) * 1.02, dt = (asp > 1 ? 2.2 : 1.5) / COLS, p = R * dt, fx = Math.floor(ROWS / 36);
      for (let l = 0; l < ROWS; l++) for (let c = 0; c < COLS; c++, i++) {
        const f = Math.floor(l / 36), t = (c - (COLS - 1) / 2) * dt, x = R * Math.sin(t), z = (R - R * Math.cos(t)) * .8;
        const y0 = ((fx - 1) / 2 - f) * p * 41 + (17.5 - l % 36) * p, inc = f % 2 ? .07 : -.07;
        por(i, x, y0 + x * inc, z, 0, 1, p * .37, 1, Math.abs(t) / (dt * COLS / 2));
      }
    }
    return [P, A];
  }

  let pt, bo, ne, co, tPos, tAtr, tPainel, alvos = {}, vao, escala = 1;
  const pixels = new Uint8Array(N * 4);

  function montar() {
    pt = programa(VERTICE, PONTO); bo = programa(TELA, BORRAR); ne = programa(TELA, NEVOA); co = programa(TELA, COMPOR);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    tPos = tAtr = null; alvos = {}; larg = 0;
    tPainel = gl.createTexture();
    medir();
  }
  function estante() {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    [tPos, tAtr].forEach(function (t) { if (t) gl.deleteTexture(t); });
    const nova = function () {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA32F, COLS, ROWS, FORMAS.length);
      [['MIN', gl.NEAREST], ['MAG', gl.NEAREST]].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + f[0] + '_FILTER'], f[1]); });
      return t;
    };
    tPos = nova(); tAtr = nova();
    FORMAS.forEach(function (n, k) {
      const f = forma(n);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tPos); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, COLS, ROWS, 1, gl.RGBA, gl.FLOAT, f[0]);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tAtr); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, COLS, ROWS, 1, gl.RGBA, gl.FLOAT, f[1]);
    });
    gl.bindTexture(gl.TEXTURE_2D, tPainel);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }
  function alvo(nome, w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (alvos[nome]) { gl.deleteTexture(alvos[nome].t); gl.deleteFramebuffer(alvos[nome].f); }
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (FLUTUA) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x, gl.LINEAR); });
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x, gl.CLAMP_TO_EDGE); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    alvos[nome] = { t: t, f: f, w: w, h: h };
  }

  let larg = 0, altu = 0;
  /* Devolve true quando a grade mudou de proporção: quem desenha no painel precisa redesenhar. */
  function medir(qualidade) {
    if (qualidade) escala = qualidade;
    const l = canvas.clientWidth, a = Math.max(1, canvas.clientHeight), emPe = l / a < .85;
    const nit = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3e6 / Math.max(1, l * a))) * escala;
    const w = Math.max(2, Math.round(l * nit)), h = Math.max(2, Math.round(a * nit)), nova = l / a;
    const muda = Math.abs(nova - asp) > .004 || !tPos;
    if (w !== larg || h !== altu) {
      larg = canvas.width = w; altu = canvas.height = h;
      alvo('a', w / 4, h / 4); alvo('b', w / 4, h / 4); alvo('c', w / 14, h / 14); alvo('d', w / 14, h / 14); alvo('n', w / 6, h / 6);
    }
    if (!muda) return false;
    asp = nova; COLS = emPe ? 96 : 192; ROWS = emPe ? 144 : 72;
    api.COLS = COLS; api.ROWS = ROWS;
    estante();
    return true;
  }

  function matriz(rx, ry, rz) {
    const g = Math.PI / 180, a = rx * g, b = ry * g, c = rz * g;
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c);
    return [cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, -cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, sb, -sa * cb, ca * cb];
  }

  /* O que o painel mostra. tinta: RGBA de um canvas COLS×ROWS; alfa vira brilho, vermelho contra azul vira cor.
     Cada luz persegue o seu alvo: acende rápido, apaga devagar, como um LED de verdade, e pode mudar de ideia no meio. */
  const alvoLuz = new Float32Array(N), alvoCor = new Uint8Array(N), agoraLuz = new Float32Array(N);
  let mexendo = false;
  function painel(tinta, seco) {
    for (let i = 0; i < N; i++) {
      const a = tinta[i * 4 + 3];
      alvoLuz[i] = a / 255;
      if (a > 20) alvoCor[i] = tinta[i * 4] > tinta[i * 4 + 2] + 40 ? 255 : 0;
      if (seco) { agoraLuz[i] = alvoLuz[i]; pixels[i * 4] = a; pixels[i * 4 + 1] = alvoCor[i]; }
    }
    mexendo = true;
  }
  function animar(dt) {
    if (!mexendo || gl.isContextLost()) return;
    mexendo = false;
    for (let i = 0; i < N; i++) {
      const falta = alvoLuz[i] - agoraLuz[i];
      if (alvoLuz[i] > .1) pixels[i * 4 + 1] = alvoCor[i];   // a cor muda mesmo em luz que já estava acesa
      if (falta === 0) continue;
      if (Math.abs(falta) < .006) agoraLuz[i] = alvoLuz[i];
      else { agoraLuz[i] += falta * (1 - Math.exp(-dt * (falta > 0 ? 9 + 20 * acaso[i] : 3.5 + 9 * acaso[i]))); mexendo = true; }
      pixels[i * 4] = agoraLuz[i] * 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, tPainel); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  const ondas = new Float32Array(24); let proxima = 0;
  function onda(x, z, t, forca) { ondas.set([x, z, t, forca], proxima * 4); proxima = (proxima + 1) % 6; }

  const ligar = function (un, tex, onde, tipo) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(tipo || gl.TEXTURE_2D, tex); gl.uniform1i(onde, un); };
  const passe = function (pr, destino, w, h) { gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, destino); gl.viewport(0, 0, w, h); };

  /* e: a, b, k, tempo, ligado, arco, barra, brilho, tam, giro, glow,
        arf, gir, rol, alvo, desv, dist, f, rato, espelho, piso, ambar, prata */
  function quadro(e) {
    if (gl.isContextLost()) return;
    gl.disable(gl.BLEND);
    const pontos = function (altura, baixo, espelho) {
      const u = pt.u;
      ligar(0, tPos, u.uPos, gl.TEXTURE_2D_ARRAY); ligar(1, tAtr, u.uAtr, gl.TEXTURE_2D_ARRAY); ligar(2, tPainel, u.uPainel);
      gl.uniform1i(u.uA, FORMAS.indexOf(e.a)); gl.uniform1i(u.uB, FORMAS.indexOf(e.b || e.a)); gl.uniform1i(u.uCols, COLS);
      gl.uniform1f(u.uK, e.k || 0); gl.uniform1f(u.uTempo, e.tempo); gl.uniform1f(u.uAsp, asp);
      gl.uniform1f(u.uF, e.f); gl.uniform1f(u.uDist, e.dist); gl.uniform1f(u.uAlt, altura); gl.uniform1f(u.uBaixo, baixo);
      gl.uniform1f(u.uEspelho, espelho); gl.uniform1f(u.uPiso, e.piso || 0); gl.uniform1f(u.uLigado, e.ligado);
      gl.uniform1f(u.uArco, e.arco || 0); gl.uniform1f(u.uBarra, e.barra || 0);
      gl.uniform1f(u.uBrilho, e.brilho); gl.uniform1f(u.uTam, e.tam || 1); gl.uniform1f(u.uGiro, e.giro || 0);
      gl.uniformMatrix3fv(u.uR, false, matriz(e.arf || 0, e.gir || 0, e.rol || 0));
      gl.uniform3fv(u.uAlvo, e.alvo); gl.uniform3fv(u.uDesv, e.desv);
      gl.uniform4fv(u.uRato, e.rato); gl.uniform4fv(u.uOndas, ondas);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.disable(gl.BLEND);
    };
    const A = alvos.a, B = alvos.b, C = alvos.c, D = alvos.d, Q = alvos.n;
    gl.clearColor(0, 0, 0, 1);
    passe(pt, A.f, A.w, A.h); gl.clear(gl.COLOR_BUFFER_BIT); if (e.brilho > .004) pontos(A.h, 1, 0);
    const borrar = function (de, para, x, y) { passe(bo, para.f, para.w, para.h); ligar(0, de.t, bo.u.uTex); gl.uniform2f(bo.u.uPasso, x / para.w, y / para.h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    borrar(A, B, 1, 0); borrar(B, A, 0, 1); borrar(A, C, 1, 0); borrar(C, D, 0, 1); borrar(D, C, 2, 0); borrar(C, D, 0, 2);
    passe(ne, Q.f, Q.w, Q.h); gl.uniform1f(ne.u.uAsp, asp); gl.uniform1f(ne.u.uTempo, e.tempo); gl.uniform4fv(ne.u.uAmbar, e.ambar); gl.uniform4fv(ne.u.uPrata, e.prata); gl.drawArrays(gl.TRIANGLES, 0, 3);
    passe(co, null, larg, altu); ligar(0, Q.t, co.u.uNevoa); ligar(1, A.t, co.u.uPerto); ligar(2, D.t, co.u.uLonge);
    gl.uniform1f(co.u.uGlow, e.glow === undefined ? 1 : e.glow); gl.uniform1f(co.u.uTempo, e.tempo); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (e.brilho > .004) { gl.useProgram(pt.p); if (e.espelho > .004) pontos(altu, 0, e.espelho); pontos(altu, 0, 0); }
  }

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { asp = 0; montar(); });
  const api = { COLS: COLS, ROWS: ROWS, quadro: quadro, painel: painel, animar: animar, onda: onda, medir: medir, proporcao: function () { return asp; } };
  montar();
  return api;
};
