/* Celular e suporte 3D da landing. WebGL2 puro, sem biblioteca.
   criarPalco(canvas, window.APARELHO, leve) devolve { quadro, numeros, medir, limpar }
   ou null quando não há WebGL2: a página mostra então as imagens paradas. */
window.criarPalco = async function (canvas, dados, leve) {
  'use strict';
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl || !('DecompressionStream' in window)) return null;

  const VERTICE = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aMat;
  uniform mat3 uGiro, uVista; uniform vec3 uLugar, uPivo, uDesl; uniform float uTam, uAsp, uCam, uEspelho, uPiso;
  out vec3 vNor, vVer, vCor; out vec2 vUv; out float vAsp, vMet, vSome, vProf, vSombra; flat out int vTela;
  void main() {
    vSombra = 1.;
    int m = int(aMat + .5);
    vec3 a = aPos * (m == 9 ? 2.04797 : 1.02397);
    vec3 p = uGiro * (a * uTam) + uLugar, n = uGiro * aNor;
    vSome = 1.;
    if (uEspelho > 0.) { vSome = uEspelho * exp(-max(p.y - uPiso, 0.) * 2.6); p.y = 2. * uPiso - p.y; n.y = -n.y; }
    p = uVista * (p - uPivo) + uPivo + uDesl;
    vNor = uVista * n; vVer = vec3(0., 0., uCam) - p; vProf = uCam - p.z;
    vUv = vec2(a.x / .4530 * .5 + .5, .5 - a.y / .9690 * .5);
    vTela = m == 4 ? 1 : 0;
    vCor = vec3(.030, .028, .033); vAsp = .42; vMet = .35;              // corpo: preto veludo
    if (m == 1 || m == 5) { vCor = vec3(.42, .43, .455); vAsp = .30; vMet = 1.; } // aro: prata lunar
    if (m == 2) { vCor = vec3(.05, .055, .07); vAsp = .06; vMet = .6; }           // lentes
    if (m == 3) { vCor = vec3(.008); vAsp = .45; vMet = 0.; }           // plástico
    if (m == 7) { vCor = vec3(.34, .33, .31); vAsp = .5; vMet = 0.; }   // flash
    if (m == 8) { vCor = vec3(0.); vAsp = .2; vMet = 1.; }              // furo da câmera
    if (m == 9) { vCor = vec3(.62, .635, .67); vAsp = .36; vMet = 1.; vSombra = mix(.30, 1., smoothstep(-.02, .55, aPos.y * 2.04797)) * mix(.45, 1., smoothstep(-.35, .35, aPos.z * 2.04797)); }  // suporte: prata acetinada
    float d = uCam - p.z;
    gl_Position = vec4(p.x * uCam / uAsp, p.y * uCam, d * 1.0115 - .16092, d);
  }`;

  const PONTO = `#version 300 es
  precision highp float;
  in vec3 vNor, vVer, vCor; in vec2 vUv; in float vAsp, vMet, vSome, vProf, vSombra; flat in int vTela;
  uniform sampler2D uTelaA, uTelaB, uAtlas, uLinha;
  uniform float uMescla, uBrilho, uForca, uChao, uFoco, uLente, uProg, uNitido; uniform vec2 uConta, uFim; uniform vec4 uDig;
  out vec4 cor;
  // Estúdio: softbox de prata no alto à esquerda, tira de âmbar à direita, contraluz fria.
  // Quando pousa, o letreiro no chão também ilumina por baixo.
  float caixa(vec3 r, vec3 d, float abre, float asp) { return smoothstep(abre - .10 - asp * .5, abre + .10 + asp * .4, dot(r, d)); }
  vec3 estudio(vec3 r, float a) {
    vec3 c = mix(vec3(.010, .009, .012), vec3(.085, .087, .095), smoothstep(-.4, 1., r.y));
    c += vec3(.80, .82, .87) * 1.5 * caixa(r, normalize(vec3(-.55, .62, .56)), .84, a);
    c += vec3(1., .53, .11) * mix(1.5, .35, smoothstep(.3, .42, a)) * caixa(r, normalize(vec3(.92, -.02, .30)), .92, a);
    c += vec3(.62, .65, .72) * .8 * caixa(r, normalize(vec3(-.96, .10, -.20)), .88, a);
    c += vec3(.62, .65, .72) * .5 * caixa(r, normalize(vec3(.35, .90, -.25)), .86, a);
    c += vec3(1., .50, .09) * uChao * (vMet > .99 && vAsp > .35 ? .10 : 1.) * caixa(r, normalize(vec3(.1, -.86, .45)), .62, a + .2);
    return c;
  }
  // O cronômetro não é uma imagem regravada: cada algarismo sai de um atlas, na posição medida no app.
  vec3 cronometro(vec3 t, vec2 uv, float turvo, float escala) {
    vec2 p = uv * vec2(780., 1628.);
    bool alto = p.y < 775.;
    float s = alto ? 1. : .6399, base = alto ? 758. : 1030., passo = 246.1 * s;
    float casa = (p.x - (alto ? 273.5 : 315.5)) / passo + .5, qy = (p.y - base + 326. * s) / (344. * s);
    if (casa >= 0. && casa < 2. && qy > 0. && qy < 1.) {
      int i = int(casa) + (alto ? 0 : 2);
      float lod = max(0., log2(max(escala / s * uNitido, 1e-4))) + turvo;
      float a = textureLod(uAtlas, vec2((uDig[i] + fract(casa)) / 10., qy), lod).r;
      t = mix(t, alto ? vec3(.961) : vec3(.604, .396, .110), a);
    }
    vec2 l = (p - vec2(190., 1350.)) / vec2(400., 44.);
    if (l.x > 0. && l.x < 1. && l.y > 0. && l.y < 1.) t = mix(t, vec3(.573, .573, .60), textureLod(uLinha, l, max(0., log2(max(escala * 2., 1e-4))) + turvo).r);
    if (p.x > 230. && p.x < 230. + 320. * uProg && abs(p.y - 1325.) < 3.2 + turvo) t = mix(t, vec3(1., .624, .102), .95 / (1. + turvo));
    return t;
  }
  vec3 ler(sampler2D s, vec2 uv, float turvo) {
    if (turvo < .4) return texture(s, uv, turvo).rgb;
    // Desfoque de lente: cinco amostras num nível menor em vez de um bloco só.
    float l = turvo - .6; vec2 d = exp2(turvo) * vec2(1. / 1170., 1. / 2442.) * .8;
    return (texture(s, uv, l).rgb * 2. + texture(s, uv + d, l).rgb + texture(s, uv - d, l).rgb + texture(s, uv + vec2(d.x, -d.y), l).rgb + texture(s, uv + vec2(-d.x, d.y), l).rgb) / 6.;
  }
  void main() {
    vec3 n = normalize(vNor), v = normalize(vVer); if (dot(n, v) < 0.) n = -n;
    float nv = max(dot(n, v), 0.), f = pow(1. - nv, 5.);
    vec3 r = normalize(reflect(-v, n) - vec3(vVer.xy * .22, 0.));   // a luz está perto: varia ao longo da peça
    float forca = uForca * vSome * smoothstep(uFim.x, uFim.y, gl_FragCoord.y);
    vec2 px = vUv * vec2(780., 1628.); float escala = max(length(dFdx(px)), length(dFdy(px)));
    if (vTela == 1) {
      float turvo = clamp(uLente + abs(vProf - uFoco) * uNitidez0(), 0., 6.);
      vec3 a = ler(uTelaA, vUv, turvo); if (uConta.x > .5) a = cronometro(a, vUv, turvo, escala);
      if (uMescla > 0.) { vec3 b = ler(uTelaB, vUv, turvo); if (uConta.y > .5) b = cronometro(b, vUv, turvo, escala); a = mix(a, b, uMescla); }
      a = pow(a, vec3(2.2));
      cor = vec4(pow(a * uBrilho + estudio(r, .10) * (.0025 + f * .45), vec3(1. / 2.2)), 1.) * forca; return;
    }
    vec3 f0 = mix(vec3(.04), vCor, vMet);
    float luz = max(dot(n, normalize(vec3(-.5, .65, .6))), 0.) * 1.5 + max(dot(n, normalize(vec3(.8, .1, .5))), 0.) * .35 + .16;
    vec3 c = vCor * (1. - vMet) * luz + (f0 + (1. - f0) * f * (1. - vAsp * .7)) * estudio(r, vAsp);
    if (vMet > .99 && vAsp > .35) c = (c + vCor * (.05 + .20 * pow(max(dot(n, normalize(vec3(-.45, .35, .8))), 0.), 2.) + .16 * smoothstep(.55, 1., n.y))) * vSombra;   // acetinado: devolve a sala inteira
    c = c / (1. + c * .35);
    cor = vec4(pow(c, vec3(1. / 2.2)), 1.) * forca;
  }`.replace('uNitidez0()', 'uAbertura').replace('uProg, uNitido;', 'uProg, uNitido, uAbertura;');

  function compilar(tipo, fonte) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const abrir = async function (texto) {
    const b = Uint8Array.from(atob(texto), function (c) { return c.charCodeAt(0); });
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  };
  const carregar = async function (src) {
    const b = await (await fetch(src)).blob();
    return createImageBitmap(b, leve ? { resizeWidth: 780, resizeHeight: 1628, resizeQuality: 'high' } : {});
  };

  const nomes = Object.keys(dados.telas);
  const [malha, base, ...imagens] = await Promise.all([abrir(dados.malha), abrir(dados.suporte), ...nomes.map(function (n) { return carregar(dados.telas[n]); })]);

  /* Atlas do cronômetro: os dez algarismos na fonte do app, desenhados uma vez só. */
  const nitido = leve ? .75 : 1.5;
  const atlas = document.createElement('canvas');
  atlas.width = Math.round(2461 * nitido); atlas.height = Math.round(344 * nitido);
  (function () {
    const c = atlas.getContext('2d');
    c.scale(nitido, nitido); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '300 439.6px Outfit, sans-serif';
    for (let i = 0; i < 10; i++) c.fillText(String(i), 246.1 * (i + .5), 326);
  })();
  const linha = document.createElement('canvas'); linha.width = 800; linha.height = 88;
  const caneta = linha.getContext('2d', { willReadFrequently: true });

  let u, pecas, texturas, tAtlas, tLinha, vazio = false;
  const UNI = ['uGiro', 'uVista', 'uLugar', 'uPivo', 'uDesl', 'uTam', 'uAsp', 'uCam', 'uEspelho', 'uPiso', 'uTelaA', 'uTelaB', 'uAtlas', 'uLinha', 'uMescla', 'uBrilho', 'uForca', 'uChao', 'uFoco', 'uLente', 'uProg', 'uNitido', 'uAbertura', 'uConta', 'uFim', 'uDig'];

  function textura(fonte, mapas) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
    if (mapas) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const fino = gl.getExtension('EXT_texture_filter_anisotropic');
      if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  }
  function peca(dado) {
    const cab = new Uint32Array(dado, 0, 2), nv = cab[0], vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(dado, 16, nv * 10), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(dado.slice(16 + nv * 10)), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 10, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 10, 9);
    return { vao: vao, total: cab[1] };
  }
  function montar() {
    const prog = gl.createProgram();
    gl.attachShader(prog, compilar(gl.VERTEX_SHADER, VERTICE));
    gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, PONTO));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    u = {}; UNI.forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    pecas = { fone: peca(malha), suporte: peca(base) };
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    texturas = {}; nomes.forEach(function (n, i) { texturas[n] = textura(imagens[i], true); });
    tAtlas = textura(atlas, true); tLinha = textura(linha, true);
    [['uTelaA', 0], ['uTelaB', 1], ['uAtlas', 2], ['uLinha', 3]].forEach(function (x) { gl.uniform1i(u[x[0]], x[1]); });
    gl.uniform1f(u.uNitido, nitido);
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    escrita = '';
  }
  let escrita = '', dig = [4, 5, 0, 0], prog01 = 0;
  montar();

  let asp = 1;
  function medir(qualidade) {
    const l = canvas.clientWidth, a = canvas.clientHeight;
    const nitidez = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / Math.max(1, l * a))) * (qualidade || 1);
    const w = Math.round(l * nitidez), h = Math.round(a * nitidez);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; vazio = false; }
    asp = l / Math.max(1, a);
  }

  /* X · Y · Z em graus, em colunas. */
  function giro(rx, ry, rz) {
    const g = Math.PI / 180, a = rx * g, b = ry * g, c = rz * g;
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c);
    return [cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, -cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, sb, -sa * cb, ca * cb];
  }

  /* resta: segundos que faltam na sessão. Só a linha pequena vira textura, e só quando o texto muda. */
  function numeros(resta) {
    resta = Math.max(0, Math.min(2700, Math.round(resta)));
    const mi = Math.floor(resta / 60), se = resta % 60, foi = 2700 - resta;
    dig = [Math.floor(mi / 10), mi % 10, Math.floor(se / 10), se % 10]; prog01 = foi / 2700;
    const t = (foi < 60 ? foi + 's' : Math.floor(foi / 60) + 'm') + ' de foco \u00b7 sem pausas';
    if (t === escrita) return;
    escrita = t;
    caneta.fillStyle = '#000'; caneta.fillRect(0, 0, 800, 88);
    caneta.fillStyle = '#fff'; caneta.textAlign = 'center'; caneta.font = '400 52px Outfit, sans-serif';
    caneta.fillText(t, 400, 56);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tLinha);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, linha); gl.generateMipmap(gl.TEXTURE_2D);
  }

  function limpar() { if (vazio || gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); vazio = true; }

  function traco(q, qual, giroM, lugar, tam, espelho, forca) {
    gl.uniformMatrix3fv(u.uGiro, false, giroM); gl.uniform3fv(u.uLugar, lugar); gl.uniform1f(u.uTam, tam);
    gl.uniform1f(u.uEspelho, espelho); gl.uniform1f(u.uForca, forca);
    gl.bindVertexArray(pecas[qual].vao);
    gl.drawElements(gl.TRIANGLES, pecas[qual].total, gl.UNSIGNED_SHORT, 0);
  }

  /* q: cam, arf, gir, pivo, desl, chao, forca, espelho, piso, fim,
        fone { pos, rx, ry, rz, tam, a, b, mescla, brilho, foco, abertura, lente }, suporte { pos, giro, tam, forca } */
  function quadro(q) {
    if (gl.isContextLost()) return;
    vazio = false;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const f = q.fone, s = q.suporte;
    gl.uniformMatrix3fv(u.uVista, false, giro(q.arf || 0, q.gir || 0, 0));
    gl.uniform3fv(u.uPivo, q.pivo || [0, 0, 0]); gl.uniform3fv(u.uDesl, q.desl || [0, 0, 0]);
    gl.uniform1f(u.uAsp, asp); gl.uniform1f(u.uCam, q.cam || 5.2); gl.uniform1f(u.uChao, q.chao || 0); gl.uniform1f(u.uPiso, q.piso || 0);
    gl.uniform1f(u.uMescla, f.mescla || 0); gl.uniform1f(u.uBrilho, f.brilho === undefined ? 1 : f.brilho);
    gl.uniform1f(u.uFoco, f.foco || 0); gl.uniform1f(u.uAbertura, f.abertura || 0); gl.uniform1f(u.uLente, f.lente || 0);
    const fim = q.fim || [-2, -1]; gl.uniform2f(u.uFim, fim[0] * canvas.height, fim[1] * canvas.height);   // o aparelho some no escuro entre estas duas alturas
    gl.uniform1f(u.uProg, prog01); gl.uniform4fv(u.uDig, dig); gl.uniform2f(u.uConta, f.a === 'foco' ? 1 : 0, f.b === 'foco' ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texturas[f.a]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texturas[f.b || f.a]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tAtlas);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tLinha);
    const gf = giro(f.rx, f.ry, f.rz), forca = q.forca === undefined ? 1 : q.forca;
    const gs = s && giro(0, s.giro || 0, 0);
    if (q.espelho > .004) {
      if (s) traco(q, 'suporte', gs, s.pos, s.tam, q.espelho, forca * s.forca);
      traco(q, 'fone', gf, f.pos, f.tam, q.espelho, forca);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    if (s && s.forca > .004) traco(q, 'suporte', gs, s.pos, s.tam, 0, forca * s.forca);
    traco(q, 'fone', gf, f.pos, f.tam, 0, forca);
  }

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { montar(); vazio = false; });
  medir(); numeros(2700);
  return { quadro: quadro, numeros: numeros, medir: medir, limpar: limpar };
};
