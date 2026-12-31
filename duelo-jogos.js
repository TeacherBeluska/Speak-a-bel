// Os três jogos do 1VS1: desenho do tabuleiro e animação das jogadas. As regras, os sorteios e a vez ficam no banco.
// Cada jogo devolve { mostrar(partida), animar(evento) -> Promise, placar(partida, numero), linhas(d) }:
//   mostrar  = deixa o tabuleiro igual ao estado recebido, sem animação
//   animar   = anima a última jogada (a mesma nos dois aparelhos)
//   agir     = chamada pelo jogo quando o aluno da vez faz a jogada liberada
// Para acrescentar um jogo: linha em duelo_jogos, regra em private.duelo_aplicar (banco) e uma entrada em JOGOS_DUELO.
var LINHA = '#5b3a1e', COR = ['', '#e0587c', '#3f7fd6'];
function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// ---------- Sons gerados no navegador (mesmos timbres dos jogos dos níveis) ----------
var Som = (function () {
  var c;
  function ctx() { try { c = c || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume(); } catch (e) {} return c; }
  document.addEventListener('pointerdown', ctx);
  function tom(f, t0, dur, tipo, vol, f2) {
    if (Som.mudo || !ctx() || c.state !== 'running') return;
    var t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
  }
  function trompete(notas) {
    if (Som.mudo || !ctx() || c.state !== 'running') return;
    notas.forEach(function (n) {
      var t = c.currentTime + n[1], o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = n[0]; f.type = 'lowpass'; f.frequency.value = 1800; f.Q.value = 2;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .04); g.gain.setValueAtTime(.12, t + n[2] * .75); g.gain.exponentialRampToValueAtTime(.0001, t + n[2]);
      o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + n[2] + .05);
    });
  }
  return {
    mudo: false, // ligado só durante o CARD CLASH, que tem botão de som
    certo: function () { tom(1318.5, 0, .6, 'sine', .22); tom(1975.5, .1, .7, 'sine', .16); },
    errado: function () { tom(196, 0, .32, 'square', .07, 110); },
    vez: function () { tom(659, 0, .18, 'triangle', .15); tom(880, .14, .3, 'triangle', .15); },
    papel: function () { tom(900, 0, .12, 'triangle', .05, 300); },
    lapis: function () { tom(320, 0, .12, 'sawtooth', .03, 180); tom(300, .2, .14, 'sawtooth', .03, 160); },
    pino: function (i) { tom(700 + i * 45, 0, .09, 'triangle', .12); },
    virar: function () { tom(500, 0, .16, 'triangle', .1, 900); tom(700, .12, .2, 'triangle', .12, 1200); },
    empate: function () { tom(440, 0, .2, 'triangle', .14); tom(440, .24, .3, 'triangle', .14); },
    passo: function () { tom(520, 0, .09, 'triangle', .13, 700); },
    dado: function () { [0, .13, .26, .42, .62, .86].forEach(function (t) { tom(260, t, .06, 'square', .05, 160); }); },
    subir: function () { [523, 659, 784, 1046].forEach(function (f, i) { tom(f, i * .16, .22, 'triangle', .15); }); },
    descer: function () { tom(700, 0, 1, 'sine', .15, 160); },
    vitoria: function () { trompete([[523.25, 0, .16], [659.25, .16, .16], [783.99, .32, .16], [1046.5, .5, .7]]); },
    fim: function () { tom(523, 0, .3, 'triangle', .15); tom(440, .25, .5, 'triangle', .15); }
  };
})();

// ---------- Desenho à mão: contorno tremido (lapis) e textura de giz de cera (giz) ----------
var DEFS = '<svg class="defs" aria-hidden="true"><defs>' +
  '<filter id="lapis" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>' +
  '<filter id="giz" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".5 .12" numOctaves="3" seed="8" result="r"/>' +
  '<feColorMatrix in="r" values="0 1.1 0 0 .47  0 1.1 0 0 .45  0 1.1 0 0 .41  0 0 0 0 1" result="b"/><feComposite in="b" in2="SourceAlpha" operator="in" result="t"/>' +
  '<feBlend in="t" in2="SourceGraphic" mode="multiply" result="m"/><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4" result="o"/><feDisplacementMap in="m" in2="o" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>';
var P = 'stroke="' + LINHA + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
function estrela(x, y, r, cor) {
  for (var i = 0, p = []; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; p.push((x + q * Math.cos(a)).toFixed(1) + ',' + (y + q * Math.sin(a)).toFixed(1)); }
  return '<polygon points="' + p.join(' ') + '" fill="' + cor + '" ' + P + '/>';
}
function lapis(x, y, giro, cor) {
  return '<g transform="translate(' + x + ' ' + y + ') rotate(' + giro + ')" ' + P + '><rect x="0" y="-9" width="14" height="18" rx="4" fill="#f08ca6"/><rect x="14" y="-9" width="9" height="18" fill="#c9c9c9"/><rect x="23" y="-9" width="86" height="18" fill="' + cor + '"/><path d="M23-3H109M23 3H109" stroke-width="1.2"/><path d="M109-9 133 0 109 9z" fill="#f3d3a2"/><path d="M125-3 133 0 125 3z" fill="' + LINHA + '"/></g>';
}
function borracha(x, y, giro) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + giro + ')" ' + P + '><rect width="46" height="24" rx="5" fill="#f7b3c5"/><rect x="18" width="28" height="24" rx="3" fill="#8dbcf5"/></g>'; }
function regua(x, y, giro, n) {
  for (var i = 1, t = ''; i < n; i++) t += 'M' + i * 14 + ' 0v' + (i % 5 ? 7 : 12);
  return '<g transform="translate(' + x + ' ' + y + ') rotate(' + giro + ')" ' + P + '><rect width="' + n * 14 + '" height="24" rx="3" fill="#ffd97a"/><path d="' + t + '" stroke-width="1.8"/></g>';
}
function clipe(x, y, giro) { return '<path transform="translate(' + x + ' ' + y + ') rotate(' + giro + ')" d="M6 40V10a8 8 0 0 1 16 0v34a12 12 0 0 1-24 0V14" fill="none" stroke="#6f8fb0" stroke-width="3.5" stroke-linecap="round"/>'; }
function marcador(x, y, cor, h) { return '<path d="M' + x + ' ' + y + 'h26v' + h + 'l-13-12-13 12z" fill="' + cor + '" ' + P + '/>'; }
function simbolo(n, x, y, novo) {
  var c = 'class="traco' + (novo ? ' novo' : '') + '" stroke="' + COR[n] + '"';
  return n === 1
    ? '<g filter="url(#lapis)"><path ' + c + ' stroke-width="13" d="M' + (x - 30) + ' ' + (y - 29) + 'Q' + (x + 4) + ' ' + (y - 2) + ' ' + (x + 31) + ' ' + (y + 30) + '"/><path ' + c + ' stroke-width="13" d="M' + (x + 30) + ' ' + (y - 31) + 'Q' + (x + 2) + ' ' + (y + 2) + ' ' + (x - 31) + ' ' + (y + 29) + '"/></g>'
    : '<g filter="url(#lapis)"><path ' + c + ' stroke-width="13" d="M' + (x + 6) + ' ' + (y - 32) + 'C' + (x - 50) + ' ' + (y - 36) + ' ' + (x - 44) + ' ' + (y + 34) + ' ' + x + ' ' + (y + 32) + 'C' + (x + 46) + ' ' + (y + 30) + ' ' + (x + 42) + ' ' + (y - 34) + ' ' + (x - 6) + ' ' + (y - 31) + '"/></g>';
}
function svgDe(html) { return '<svg viewBox="0 0 520 440" aria-hidden="true">' + html + '</svg>'; }

// ---------- TIC TAC TOE: folha de caderno ----------
function fundoVelha() {
  for (var i = 0, h = '', f = ''; i < 13; i++) { h += '<path d="M62 ' + (62 + i * 28) + 'H458" stroke="#bcd4ea" stroke-width="2"/>'; f += '<circle cx="' + (84 + i * 29) + '" cy="30" r="6" fill="#e9d3ae" ' + P + '/><path d="M' + (84 + i * 29) + ' 30c-8-26 10-26 6-2" fill="none" stroke="#7c8da0" stroke-width="4"/>'; }
  return '<g filter="url(#giz)">' + marcador(420, 8, '#62c1b5', 70) + '<path d="M66 26 462 22 464 424 60 428z" fill="#ead2a8" ' + P + '/></g><g filter="url(#lapis)"><path d="M58 18H456L458 416 54 420z" fill="#fffdf6" ' + P + '/>' + h + '<path d="M92 48V416" stroke="#f4a9b8" stroke-width="2.5"/></g><g filter="url(#lapis)">' + f + '</g>' +
    '<g filter="url(#giz)">' + lapis(470, 392, -78, '#ffd34a') + borracha(14, 330, -24) + regua(34, 70, 90, 16) + estrela(36, 398, 15, '#ffd34a') + estrela(490, 60, 13, '#f08ca6') + '</g>' +
    '<g filter="url(#lapis)" stroke="#6b5a4a" stroke-width="6" stroke-linecap="round" fill="none"><path d="M212 74C208 170 216 280 211 392M213 80C216 190 208 290 214 386M313 72C318 180 308 270 314 390M116 180C210 174 320 186 412 179M112 283C220 289 310 278 414 284M118 286C200 282 330 290 408 281"/></g>';
}
function jogoDaVelha(area, partida, agir) {
  function x(i) { return 163 + (i % 3) * 100; } function y(i) { return 128 + Math.floor(i / 3) * 104; }
  area.innerHTML = '<svg viewBox="0 0 520 440">' + fundoVelha() + '<g id="marcas"></g><g id="vitoria"></g>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '<rect class="casa" data-i="' + i + '" x="' + (x(i) - 46) + '" y="' + (y(i) - 48) + '" width="92" height="96" rx="12"/>'; }).join('') + '</svg>';
  var marcas = area.querySelector('#marcas');
  function mostrar(p) {
    marcas.innerHTML = p.estado.casas.map(function (n, i) { return n ? simbolo(n, x(i), y(i)) : ''; }).join('');
    risco(p.estado.linha);
    var livre = p.minha && p.fase === 'acao';
    area.querySelectorAll('.casa').forEach(function (r) {
      var sim = livre && !p.estado.casas[r.dataset.i];
      r.classList.toggle('livre', sim);
      if (sim) { r.setAttribute('tabindex', 0); r.setAttribute('role', 'button'); r.setAttribute('aria-label', 'Square ' + (+r.dataset.i + 1)); } else ['tabindex', 'role', 'aria-label'].forEach(function (a) { r.removeAttribute(a); });
      r.onclick = sim ? function () { area.querySelectorAll('.casa').forEach(function (o) { o.classList.remove('livre'); o.onclick = o.onkeydown = null; }); agir(+r.dataset.i); } : null;
      r.onkeydown = sim ? function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.onclick(); } } : null;
    });
  }
  function risco(l) {
    var a = l && l[0], b = l && l[2];
    area.querySelector('#vitoria').innerHTML = l ? '<path class="traco novo" filter="url(#lapis)" stroke="#f5b52a" stroke-opacity=".85" stroke-width="15" d="M' + x(a) + ' ' + y(a) + 'L' + (x(b) + .1) + ' ' + (y(b) + .1) + '"/>' : '';
  }
  return {
    mostrar: mostrar,
    animar: function (ev, p) {
      if (ev.tipo !== 'casa') return Promise.resolve();
      Som.lapis(); marcas.insertAdjacentHTML('beforeend', simbolo(ev.quem, x(ev.casa), y(ev.casa), true));
      return esperar(900).then(function () { if (p.estado.linha) { risco(p.estado.linha); return esperar(1200); } });
    }
  };
}

// ---------- PLINK OH: brinquedo de papel dentro do livro ----------
// Medidas do tabuleiro (viewBox 520 x 440). Colunas de 1 a 10; as linhas pares de pinos ficam entre as colunas (1,5, 2,5...).
var PX0 = 46, PLARG = 428, PTOPO = 108, PPASSO = 24, PLANCA = 74, PCAIXA = 366, PCORES = ['#f08ca6', '#ffd34a', '#8fcf8a', '#8dbcf5', '#e0a8ef', '#f5a030', '#62c1b5'];
var PODERES = { dupla: 'DOUBLE BALL!', ioio: 'YO-YO!', fogo: 'FIRE BALL!' };
function px(c) { return PX0 + (c - .5) * PLARG / 10; }
function py(l) { return PTOPO + (l - 1) * PPASSO; }
function textoSvg(x, y, tam, cor, t, extra) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + tam + '" fill="' + cor + '" ' + (extra || 'stroke="' + cor + '" stroke-width=".8"') + '>' + t + '</text>'; }
function imagemBola(n) { return 'imagens/multiplayer/bolas/bola' + n + '.webp'; }
function chama(x, y, e) {
  return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')"><path class="chama" d="M-13 6C-20-8-8-12-10-26-2-22-2-16 0-34 8-24 5-16 11-24 11-12 20-6 13 6 8 15-8 15-13 6z" fill="#f26a1b" stroke="#b93a12" stroke-width="1.6"/><path class="chama dentro" d="M-7 6C-11-3-3-7-3-17 3-12 3-8 6-12 7-5 11-1 7 6 4 11-4 11-7 6z" fill="#ffd34a"/></g>';
}
function bola(n) { return '<image href="' + imagemBola(n) + '" x="-14.5" y="-14.5" width="29" height="29"/>'; }
function poderSvg(w) {
  var x = px(w.c), y = py(w.l), dentro = { dupla: textoSvg(0, 7, 20, '#2b2118', '2x'), fogo: chama(0, 4, .5),
    ioio: '<circle cy="2" r="8.5" fill="#e0587c" stroke="' + LINHA + '" stroke-width="2"/><circle cy="2" r="3" fill="#fffaf0"/><path d="M0-7v-9" stroke="' + LINHA + '" stroke-width="2"/>' }[w.t];
  return '<g class="poder" data-t="' + w.t + '" transform="translate(' + x + ' ' + y + ')"><g class="brilho"><circle r="15" fill="' + { dupla: '#8fd6f5', ioio: '#c9efb0', fogo: '#fff0a8' }[w.t] + '" stroke="' + LINHA + '" stroke-width="2.6"/>' + dentro + '</g></g>';
}
function caixasPlink(e) {
  var n = e.caixas.length, l = PLARG / n;
  return e.caixas.map(function (v, k) {
    var x = PX0 + k * l + 5, w = l - 10, m = x + w / 2, q = e.queimadas.indexOf(k) >= 0;
    return '<g class="caixa-p' + (q ? ' queimada' : '') + '" data-c="' + k + '">' + (q ? chama(m - 40, 340, .8) + chama(m, 338, 1) + chama(m + 40, 340, .8) : '') +
      '<g filter="url(#giz)"><path d="M' + x + ' 350h' + w + 'v68h-' + w + 'z" fill="' + (q ? '#6b5a50' : PCORES[k * 2 % 7]) + '" ' + P + '/><path d="M' + (x - 3) + ' 340h' + (w + 6) + 'v13h-' + (w + 6) + 'z" fill="' + (q ? '#4a3d36' : PCORES[(k * 2 + 1) % 7]) + '" ' + P + '/></g>' +
      '<g class="valor"><rect x="' + (m - 36) + '" y="362" width="72" height="46" rx="12" fill="' + (q ? '#ffd9cc' : '#fffaf0') + '" stroke="' + LINHA + '" stroke-width="2.6"/>' + textoSvg(m, 398, 38, q ? '#b3200f' : '#2b2118', v) + '</g></g>';
  }).join('');
}
function fundoPlink(e) {
  var h = '', t = '', l, c;
  for (l = 1; l <= e.linhas; l++) for (c = l % 2 ? 1 : 1.5; c <= e.colunas; c++) h += '<circle class="pino" data-p="' + l + ':' + c + '" cx="' + px(c) + '" cy="' + py(l) + '" r="6" fill="' + PCORES[(l + Math.floor(c)) % 7] + '" stroke="' + LINHA + '" stroke-width="2.4"/>';
  for (c = 1; c <= e.colunas; c++) t += '<g class="slot" data-s="' + c + '"><rect x="' + (px(c) - 21.4) + '" y="26" width="42.8" height="308" fill="transparent"/><circle cx="' + px(c) + '" cy="42" r="15.5" fill="' + PCORES[c % 7] + '" stroke="' + LINHA + '" stroke-width="2.6"/>' + textoSvg(px(c), 50, 24, '#2b2118', c) + '</g>';
  return '<g filter="url(#giz)"><path d="M22 20Q260-16 498 20V426H22z" fill="#f3b562" ' + P + '/><path d="M' + (PX0 - 6) + ' 26Q260 6 ' + (PX0 + PLARG + 6) + ' 26V420H' + (PX0 - 6) + 'z" fill="#e2f1fb" ' + P + '/></g>' +
    '<rect class="coluna" y="58" width="42.8" height="276" rx="12" visibility="hidden"/><g filter="url(#lapis)">' + h + '</g><g class="poderes"></g><g class="caixas"></g>' + t;
}
function plinkOh(area, partida, agir, pessoas, pontuar) {
  var slot = 5, vista = '', lancar = false, svg, bt, bolas, coluna;
  area.innerHTML = '<svg viewBox="0 0 520 440">' + fundoPlink(partida.estado) + '<g class="bolas"></g><g class="efeitos"></g></svg><button class="botao-multi acao-jogo" type="button" hidden>DROP THE BALL!</button>';
  svg = area.querySelector('svg'); bt = area.querySelector('button'); bolas = svg.querySelector('.bolas'); coluna = svg.querySelector('.coluna');
  bt.style.bottom = 'auto'; bt.style.top = '69%';
  function pintar(e) {
    svg.querySelector('.poderes').innerHTML = e.poderes.map(poderSvg).join('');
    svg.querySelector('.caixas').innerHTML = caixasPlink(e);
    vista = JSON.stringify([e.poderes, e.caixas]);
  }
  function escolher(s) {
    slot = s;
    coluna.setAttribute('x', px(s) - 21.4);
    if (bolas.firstChild) bolas.firstChild.setAttribute('transform', 'translate(' + px(s) + ' ' + PLANCA + ')');
    svg.querySelectorAll('.slot').forEach(function (g) { g.classList.toggle('escolhido', lancar && +g.dataset.s === s); });
  }
  function liberar(sim) {
    lancar = sim; bt.hidden = !sim;
    svg.classList.toggle('lancar', sim); coluna.setAttribute('visibility', sim ? 'visible' : 'hidden');
    escolher(slot);
  }
  function soltar() { liberar(false); agir(slot); }
  bt.onclick = soltar;
  svg.querySelectorAll('.slot').forEach(function (g) { g.onclick = function () { if (lancar) { Som.passo(); escolher(+g.dataset.s); } }; });
  document.addEventListener('keydown', function tecla(e) {
    if (!area.isConnected) { document.removeEventListener('keydown', tecla); return; }
    var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!lancar || !document.getElementById('janela').hidden) return;
    if (d) { e.preventDefault(); Som.passo(); escolher(Math.max(1, Math.min(partida.estado.colunas, slot + d))); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.tagName !== 'BUTTON') { e.preventDefault(); soltar(); }
  });

  // ---------- Efeitos ----------
  var efeitos = svg.querySelector('.efeitos');
  function solto(html, quadros, ms) {
    efeitos.insertAdjacentHTML('beforeend', '<g>' + html + '</g>');
    var g = efeitos.lastChild;
    g.animate(quadros, { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { g.remove(); };
  }
  function flutuar(x, y, t, tam, cor) {
    solto(textoSvg(x, y, tam, cor, t, 'stroke="#fffaf0" stroke-width="5" paint-order="stroke" stroke-linejoin="round"'), [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-14px)', opacity: 1, offset: .6 }, { transform: 'translateY(-26px)', opacity: 0 }], tam > 30 ? 1200 : 800);
  }
  function pulsar(el) { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 320); }

  return {
    mostrar: function (p) {
      if (vista !== JSON.stringify([p.estado.poderes, p.estado.caixas])) pintar(p.estado);
      bolas.innerHTML = p.status === 'concluido' ? '' : '<g>' + bola(pessoas[p.vez].bola) + '</g>';
      liberar(p.minha && p.fase === 'acao');
    },
    // Reproduz a descida sorteada pelo banco: cada batida tem hora marcada, e os pontos sobem no placar no mesmo instante.
    animar: function (ev, p) {
      if (ev.tipo !== 'bolinha') return Promise.resolve();
      liberar(false); slot = ev.slot;
      var ncx = p.estado.caixas.length, total = somar(p.estado.lances[ev.quem - 1]) - ev.pontos, trilha = {}, vivas = {}, batidas = 0, brasa = 0;
      function xCaixa(s) { var l = PLARG / ncx, a = PX0 + s.caixa * l; return Math.max(a + 24, Math.min(a + l - 24, px(s.c))); }
      function ponto(s) { return s.tipo === 'pino' ? { t: s.t, x: px(s.c), y: py(s.l) - 20 } : s.tipo === 'caixa' ? { t: s.t, x: xCaixa(s), y: PCAIXA } : { t: s.t, x: px(s.c), y: PLANCA, topo: true }; }
      trilha[1] = [{ t: 0, x: px(ev.slot), y: PLANCA, topo: true }];
      ev.passos.forEach(function (s) {
        if (!trilha[s.b]) trilha[s.b] = [];
        trilha[s.b].push(ponto(s));
        if (s.pw === 'dupla') trilha[2] = [ponto(s)];
      });
      var fila = ev.passos.slice().sort(function (a, b) { return a.t - b.t; });
      function nasce(b, fogo) {
        bolas.insertAdjacentHTML('beforeend', '<g><path class="fio" stroke="' + LINHA + '" stroke-width="2.2" fill="none"/><g class="corpo"><g class="fogo"></g><g class="gira">' + bola(ev.bola) + '</g></g></g>');
        var g = bolas.lastChild;
        vivas[b] = { fio: g.querySelector('.fio'), corpo: g.querySelector('.corpo'), gira: g.querySelector('.gira'), g: g, i: 0, giro: 0 };
        if (fogo) incendiar(b);
      }
      function incendiar(b) { vivas[b].fogo = true; vivas[b].corpo.querySelector('.fogo').innerHTML = chama(0, 3, 1.25); }
      function bateu(s) {
        var x = px(s.c), y, el, v = vivas[s.b];
        if (s.tipo === 'topo') { Som.passo(); return; }
        total += s.p; pontuar(ev.quem, total);
        if (s.tipo === 'pino') {
          y = py(s.l); el = svg.querySelector('[data-p="' + s.l + ':' + s.c + '"]');
          Som.pino(batidas++ % 12);
          el.animate([{ r: '6px' }, { r: '10px', fill: '#fff6b0' }, { r: '6px' }], 300);
          solto('<circle cx="' + x + '" cy="' + y + '" r="13" fill="none" stroke="' + (v.fogo ? '#f26a1b' : '#ffc400') + '" stroke-width="5"/>', [{ opacity: .9 }, { opacity: 0 }], 380);
          flutuar(x + (s.b === 2 ? -15 : 15), y - 4, '+' + s.p, s.p > 4 ? 27 : 22, v.fogo ? '#d1390b' : s.p > 2 ? '#8a3fc0' : '#2b6114');
          if (s.pw) {
            svg.querySelector('.poder[data-t="' + s.pw + '"]').remove(); Som.subir();
            flutuar(Math.max(130, Math.min(390, x)), y - 24, PODERES[s.pw], 36, '#c2255c');
            if (s.pw === 'fogo') incendiar(s.b);
            if (s.pw === 'dupla') nasce(2, v.fogo);
          }
          return;
        }
        el = svg.querySelector('.caixa-p[data-c="' + s.caixa + '"]'); pulsar(el);
        (s.p < 0 ? Som.errado : Som.certo)();
        x = PX0 + (s.caixa + .5) * PLARG / ncx;
        solto('<g filter="url(#lapis)">' + estrela(x, 306, 40, s.p < 0 ? '#f7b0a3' : '#ffd34a') + '</g>' + textoSvg(x, 317, 32, '#2b2118', (s.p < 0 ? '' : '+') + s.p), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none', offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }], 1100);
        if (s.fogo) el.insertAdjacentHTML('beforeend', chama(x - 42, 344, 1) + chama(x, 342, 1.3) + chama(x + 42, 344, 1));
      }
      function mover(b, t) {
        var v = vivas[b], q = trilha[b], a, z, u, x, y, salto, vel;
        while (v.i < q.length - 2 && t >= q[v.i + 1].t) v.i++;
        a = q[v.i]; z = q[v.i + 1]; u = Math.max(0, Math.min(1, (t - a.t) / (z.t - a.t)));
        v.fio.removeAttribute('d');
        if (z.topo) { // ioiô: espera a caixa contar e sobe pelo barbante
          u = Math.max(0, (u - .3) / .7); u = u * u * (3 - 2 * u);
          x = a.x + (z.x - a.x) * u; y = a.y + (z.y - a.y) * u;
          v.fio.setAttribute('d', 'M' + z.x + ' 58L' + x + ' ' + (y - 12)); v.giro -= 14;
        } else if (a.topo) { // solta do topo: pequena espera e queda
          u = Math.max(0, (u - .3) / .7); x = a.x + (z.x - a.x) * u; y = a.y + (z.y - a.y) * u * u;
        } else { // quique com gravidade: sobe "salto" e cai acelerando até a próxima batida (mais alto quando passa por cima de um pino)
          salto = Math.abs(z.x - a.x) > 30 ? 14 : 8; vel = 2 * salto + 2 * Math.sqrt(salto * (salto + z.y - a.y));
          x = a.x + (z.x - a.x) * u; y = a.y - vel * u + (vel + z.y - a.y) * u * u; v.giro += (z.x - a.x) * .2;
        }
        v.corpo.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
        v.gira.setAttribute('transform', 'rotate(' + v.giro.toFixed(0) + ')');
        if (t >= q[q.length - 1].t && !v.fim) { v.fim = true; v.g.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }); }
        else if (v.fogo && !v.fim && t > brasa) { brasa = t + 60; solto('<circle cx="' + (x + Math.random() * 16 - 8) + '" cy="' + (y - 14) + '" r="' + (2 + Math.random() * 3) + '" fill="' + (Math.random() < .5 ? '#f26a1b' : '#ffc400') + '"/>', [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-22px)' }], 500); }
      }
      bolas.innerHTML = ''; nasce(1);
      return new Promise(function (fim) {
        var t0 = performance.now();
        (function quadro(agora) {
          var t = Math.max(0, agora - t0);
          while (fila.length && fila[0].t <= t) bateu(fila.shift());
          Object.keys(vivas).forEach(function (b) { mover(b, t); });
          if (fila.length) requestAnimationFrame(quadro); else fim();
        })(t0);
      }).then(function () { return esperar(950); }).then(function () {
        // Caixas viram e mostram os valores da próxima jogada.
        function virar(de, para) { svg.querySelectorAll('.caixa-p .valor').forEach(function (g) { g.animate([{ transform: 'scaleY(' + de + ')' }, { transform: 'scaleY(' + para + ')' }], { duration: 240, fill: 'forwards' }); }); return esperar(240); }
        Som.papel(); slot = 5;
        return virar(1, 0).then(function () { bolas.innerHTML = ''; pintar(p.estado); return virar(0, 1); });
      });
    }
  };
}

// ---------- SNAKES AND LETTERS: mapa de aventura ----------
var COLUNAS = 6;
function casaXY(n) {
  if (!n) return { x: 36, y: 392 };
  var f = Math.floor((n - 1) / COLUNAS), c = (n - 1) % COLUNAS;
  return { x: 108 + (f % 2 ? COLUNAS - 1 - c : c) * 70, y: 382 - f * 74 };
}
function escada(a, b) {
  var p = casaXY(a), q = casaXY(b), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, nx = -uy * 10, ny = ux * 10, r = '', i;
  function l(x1, y1, x2, y2) { return 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1); }
  for (i = 14; i < d - 4; i += 17) r += l(p.x + ux * i + nx, p.y + uy * i + ny, p.x + ux * i - nx, p.y + uy * i - ny);
  r = l(p.x + nx, p.y + ny, q.x + nx, q.y + ny) + l(p.x - nx, p.y - ny, q.x - nx, q.y - ny) + r;
  return '<path d="' + r + '" stroke="' + LINHA + '" stroke-width="9" stroke-linecap="round"/><path d="' + r + '" stroke="#f0b45c" stroke-width="4.5" stroke-linecap="round"/>';
}
function cobra(a, b, cor, listra) {
  var p = casaXY(a), q = casaXY(b), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), nx = -dy / d, ny = dx / d, c = '', i, t, o;
  for (i = 0; i <= 40; i++) { t = i / 40; o = Math.sin(t * Math.PI * 3) * 15 * Math.min(1, t * 5); c += (i ? 'L' : 'M') + (p.x + dx * t + nx * o).toFixed(1) + ' ' + (p.y + dy * t + ny * o).toFixed(1); }
  return '<path d="' + c + '" fill="none" stroke="' + LINHA + '" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><path d="' + c + '" fill="none" stroke="' + cor + '" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/><path d="' + c + '" fill="none" stroke="' + listra + '" stroke-width="5" stroke-dasharray="5 13" stroke-linecap="round"/>' +
    '<path d="M' + p.x + ' ' + (p.y - 13) + 'v-11m0 0-5-6m5 6 5-6" stroke="#d9364f" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="' + p.x + '" cy="' + p.y + '" rx="16" ry="14" fill="' + cor + '" ' + P + '/><circle cx="' + (p.x - 6) + '" cy="' + (p.y - 4) + '" r="4.6" fill="#fff" stroke="' + LINHA + '" stroke-width="1.6"/><circle cx="' + (p.x + 6) + '" cy="' + (p.y - 4) + '" r="4.6" fill="#fff" stroke="' + LINHA + '" stroke-width="1.6"/><circle cx="' + (p.x - 6) + '" cy="' + (p.y - 4) + '" r="1.9" fill="#2b2118"/><circle cx="' + (p.x + 6) + '" cy="' + (p.y - 4) + '" r="1.9" fill="#2b2118"/><path d="M' + (p.x - 5) + ' ' + (p.y + 6) + 'q5 4 10 0" stroke="' + LINHA + '" stroke-width="2" fill="none"/>';
}
function fundoCobras(e) {
  var h = '', t = '', n, c, cores = ['#fff3cf', '#ffd9e1', '#d9ebff', '#e3f1cc'], escadas = '', cobras = '', k = 0, tons = [['#8fcf6a', '#d8f0b8'], ['#e59bf0', '#fff'], ['#f5a030', '#ffe38a']];
  for (n = 1; n <= e.casas; n++) {
    c = casaXY(n);
    h += '<rect x="' + (c.x - 33) + '" y="' + (c.y - 34) + '" width="66" height="68" rx="6" transform="rotate(' + ((n * 37) % 5 - 2) + ' ' + c.x + ' ' + c.y + ')" fill="' + (n === e.casas ? '#ffd34a' : cores[(n + Math.floor((n - 1) / COLUNAS)) % 4]) + '" ' + P + '/>';
    t += '<text x="' + (c.x - 27) + '" y="' + (c.y - 15) + '" font-size="19" fill="#2b2118" stroke="#fffaf0" stroke-width="4" paint-order="stroke">' + n + '</text>';
    if (e.letras[n]) t += '<circle cx="' + (c.x + 3) + '" cy="' + (c.y + 8) + '" r="21" fill="#fffaf0" stroke="#e0587c" stroke-width="3" stroke-dasharray="7 4"/><text x="' + (c.x + 3) + '" y="' + (c.y + 20) + '" text-anchor="middle" font-size="35" fill="#c2255c" stroke="#c2255c">' + e.letras[n] + '</text>';
  }
  Object.keys(e.saltos).forEach(function (a) { if (e.saltos[a] > +a) escadas += escada(+a, e.saltos[a]); else { cobras += cobra(+a, e.saltos[a], tons[k % 3][0], tons[k % 3][1]); k++; } });
  c = casaXY(e.casas);
  return '<g filter="url(#giz)"><path d="M10 30Q30 6 60 22 240 6 420 20 500 4 512 34 500 200 514 400 500 440 460 428 250 440 60 430 16 440 8 404 20 200 10 30z" fill="#f3d9a4" ' + P + '/></g>' +
    '<g filter="url(#lapis)" fill="none" stroke="#b98f5e" stroke-width="2.5"><path d="M20 60q16-10 30 0M22 74q14-8 26 0M16 300l12-22 10 14 8-10 12 18z" fill="#d6e8b5"/><circle cx="36" cy="180" r="19"/><path d="M36 154v52M10 180h52M36 164l5 16-5 16-5-16z" fill="#e0587c"/><path d="M24 354c14-14-14-30 6-46" stroke-dasharray="4 7"/></g>' +
    '<g filter="url(#giz)">' + h + '<path d="M10 408h52l-8 14H18z" fill="#8fcf8a" ' + P + '/>' + marcador(488, 14, '#e0587c', 66) + estrela(36, 118, 13, '#ffd34a') + clipe(30, 18, 12) + '</g>' +
    '<text x="36" y="348" text-anchor="middle" font-size="19" fill="#2b2118" stroke="#2b2118" stroke-width=".6">START</text>' +
    '<g filter="url(#lapis)" fill="none">' + escadas + '</g><g filter="url(#lapis)">' + cobras + estrela(c.x + 3, c.y + 7, 20, '#fff3cf') + '</g>' + t;
}
function dadoSvg(n) {
  var p = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n];
  return '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="18" fill="#fffaf0" stroke="' + LINHA + '" stroke-width="6" filter="url(#lapis)"/>' + p.map(function (i) { return '<circle cx="' + (28 + i % 3 * 22) + '" cy="' + (28 + Math.floor(i / 3) * 22) + '" r="8.5" fill="#e0587c"/>'; }).join('') + '</svg>';
}
function cobrasELetras(area, partida, agir, pessoas) {
  area.innerHTML = svgDe(fundoCobras(partida.estado)) + '<div class="peca n1"><canvas></canvas></div><div class="peca n2"><canvas></canvas></div><div class="dado" hidden></div><button class="botao-multi acao-jogo" type="button" hidden>ROLL THE DICE!</button>';
  var bt = area.querySelector('button'), dado = area.querySelector('.dado'), pecas = [null, area.querySelector('.n1'), area.querySelector('.n2')];
  bt.style.bottom = 'auto'; bt.style.top = '42%';
  [1, 2].forEach(function (n) { var c = pecas[n].firstChild; c.width = c.height = 160; AvatarDesenho.retrato(c, pessoas[n].avatar || AVATAR_PADRAO, [131, 48, 230, 230]); });
  bt.onclick = function () { bt.hidden = true; agir(null); };
  function por(n, casa) { var c = casaXY(casa), o = n === 1 ? -12 : 12; pecas[n].style.left = (c.x + o) / 5.2 + '%'; pecas[n].style.top = (c.y + (n === 1 ? -4 : 8)) / 4.4 + '%'; }
  function andar(n, de, para) {
    if (de >= para) return Promise.resolve();
    Som.passo(); por(n, de + 1);
    return esperar(380).then(function () { return andar(n, de + 1, para); });
  }
  return {
    mostrar: function (p) { por(1, p.estado.pos[0]); por(2, p.estado.pos[1]); dado.hidden = true; bt.hidden = !(p.minha && p.fase === 'acao'); },
    animar: function (ev) {
      if (ev.tipo === 'letra') return andar(ev.quem, ev.de, ev.para);
      if (ev.tipo !== 'dado') return Promise.resolve();
      // O dado quica de um lado para o outro com os números trocando; ao parar, estrelinhas piscam em volta do número.
      var giro;
      function face(n, estrelas) { dado.innerHTML = dadoSvg(n) + (estrelas ? '<svg class="estrelinhas" viewBox="-100 -100 200 200">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { var a = i * Math.PI / 5; return '<g style="animation-delay:' + (i * 37 % 10) / 14 + 's">' + estrela(80 * Math.cos(a), 80 * Math.sin(a), i % 2 ? 13 : 19, i % 3 ? '#ffd34a' : '#fff3a0') + '</g>'; }).join('') + '</svg>' : ''); }
      bt.hidden = true; dado.hidden = false; dado.classList.add('rolando'); Som.dado(); face(1);
      giro = setInterval(function () { face(1 + Math.floor(Math.random() * 6)); }, 70);
      return esperar(1600).then(function () { clearInterval(giro); dado.classList.remove('rolando'); dado.classList.add('parou'); face(ev.dado, true); Som.certo(); return esperar(1300); })
        .then(function () { dado.hidden = true; dado.classList.remove('parou'); return andar(ev.quem, ev.de, ev.para); })
        .then(function () {
          if (!ev.salto) return esperar(200);
          Som[ev.salto > ev.para ? 'subir' : 'descer'](); pecas[ev.quem].classList.add('escorrega'); por(ev.quem, ev.salto);
          return esperar(1150).then(function () { pecas[ev.quem].classList.remove('escorrega'); });
        });
    }
  };
}

function somar(l) { return l.reduce(function (a, b) { return a + b; }, 0); }
// criar = monta o tabuleiro; capa = desenho da tela de escolha; acao = instrução depois do acerto;
// placar = quadro do jogador durante a partida; linhas = quadro final [rótulo, valor do jogador].
var JOGOS_DUELO = {
  tictactoe: {
    criar: jogoDaVelha, acao: 'Choose a square!',
    capa: function () { return svgDe(fundoVelha() + simbolo(1, 163, 128) + simbolo(2, 263, 232) + simbolo(1, 363, 128) + simbolo(2, 163, 336)); },
    placar: function (p, n) { return '<svg viewBox="0 0 90 90">' + simbolo(n, 45, 45) + '</svg>'; },
    linhas: function (e, x) { return [['CORRECT ANSWERS', x.acertos], ['INCORRECT ANSWERS', x.erros], ['MOVES', x.jogadas]]; }
  },
  plinkoh: {
    criar: plinkOh, acao: 'Choose a number and drop the ball!',
    capa: function () {
      var e = { colunas: 10, linhas: 9, caixas: [20, 50, 10], queimadas: [], poderes: [{ t: 'dupla', l: 4, c: 3.5 }, { t: 'fogo', l: 5, c: 8 }, { t: 'ioio', l: 7, c: 5 }] };
      return svgDe(fundoPlink(e) + e.poderes.map(poderSvg).join('') + caixasPlink(e) + '<g transform="translate(' + px(6) + ' ' + PLANCA + ')">' + bola(1) + '</g>');
    },
    placar: function (p, n) { var l = p.estado.lances[n - 1]; return '<b>' + somar(l) + '</b>points<br>' + (l.length ? '<small>' + l.join(' + ').replace(/\+ -/g, '- ') + '</small>' : ''); },
    linhas: function (e, x) { var l = e.lances[x.numero - 1]; return [['TOTAL', somar(l)], ['DROPS', l.length], ['EACH DROP', '<small>' + (l.join(' + ').replace(/\+ -/g, '- ') || '0') + '</small>'], ['CORRECT ANSWERS', x.acertos], ['INCORRECT ANSWERS', x.erros]]; }
  },
  snakes: {
    criar: cobrasELetras, acao: 'Roll the dice!',
    capa: function () { return svgDe(fundoCobras({ casas: 30, saltos: { 3: 14, 8: 19, 17: 26, 12: 5, 21: 10, 28: 13 }, letras: { 4: 'B', 9: 'S', 16: 'G', 22: 'R', 27: 'C' } })); },
    placar: function (p, n) { var c = p.estado.pos[n - 1]; return c ? 'square<b>' + c + '</b>of ' + p.estado.casas : 'at the<b>START</b>'; },
    linhas: function (e, x) { var i = x.numero - 1; return [['FINAL SQUARE', e.pos[i]], ['SQUARES MOVED', e.andou[i]], ['CORRECT ANSWERS', x.acertos], ['INCORRECT ANSWERS', x.erros]]; }
  }
};
