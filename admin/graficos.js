// Gráficos do painel, desenhados em SVG, sem biblioteca. Usado em performance.html.
// Grafico.desenhar(elemento, { tipo: 'linha' | 'colunas', rotulos, dicas, series: [{ nome, cor, valores }], empilhado, max, formato, curto })
// curto = formato do número em cima da coluna (sem ele, usa formato). Valor null = período sem dados: a coluna não aparece e a linha é interrompida.
var Grafico = (function () {
  var ALTURA = 220, TOPO = 20, BASE = 26, ESQ = 40, DIR = 14;
  var dica = null;

  // Limite do eixo: 1, 2 ou 5 x 10^n por divisão, com 4 divisões.
  function limite(maior) {
    var passo = maior / 4 || 1, p = Math.pow(10, Math.floor(Math.log10(passo)));
    var m = [1, 2, 2.5, 5, 10].filter(function (x) { return x * p >= passo - 1e-9; })[0] * p;
    return (m < 1 ? 1 : m) * 4;
  }

  function mostrarDica(html, x, y) {
    if (!dica) { dica = document.createElement('div'); dica.className = 'dica-grafico'; document.body.appendChild(dica); }
    dica.innerHTML = html;
    dica.hidden = false;
    var l = dica.offsetWidth;
    dica.style.left = Math.max(8, Math.min(innerWidth - l - 8, x - l / 2)) + 'px';
    dica.style.top = Math.max(8, y - dica.offsetHeight - 12) + 'px';
  }
  function esconderDica() { if (dica) dica.hidden = true; }
  window.addEventListener('scroll', esconderDica, true);

  function desenhar(el, g) {
    var L = Math.max(260, el.clientWidth), n = g.rotulos.length, faixa = (L - ESQ - DIR) / n, alto = ALTURA - TOPO - BASE;
    var somas = g.rotulos.map(function (_, i) {
      var v = g.series.map(function (s) { return s.valores[i] || 0; });
      return g.empilhado ? v.reduce(function (a, b) { return a + b; }, 0) : Math.max.apply(null, v);
    });
    var max = g.max || limite(Math.max.apply(null, somas));
    var y = function (v) { return TOPO + alto * (1 - v / max); }, cx = function (i) { return ESQ + faixa * (i + .5); };
    var formato = g.formato || String, h = '';
    [0, .25, .5, .75, 1].forEach(function (f) {
      h += '<line class="grade" x1="' + ESQ + '" x2="' + (L - DIR) + '" y1="' + y(max * f) + '" y2="' + y(max * f) + '"/><text x="' + (ESQ - 6) + '" y="' + (y(max * f) + 4) + '" text-anchor="end">' + formato(max * f) + '</text>';
    });
    var salto = Math.ceil(n * 46 / (L - ESQ - DIR));
    g.rotulos.forEach(function (r, i) { if ((n - 1 - i) % salto === 0) h += '<text x="' + cx(i) + '" y="' + (ALTURA - 8) + '" text-anchor="middle">' + esc(r) + '</text>'; });

    if (g.tipo === 'linha') {
      g.series.forEach(function (s) {
        var d = '', aberto = false, ultimo = -1;
        s.valores.forEach(function (v, i) { if (v == null) { aberto = false; return; } d += (aberto ? 'L' : 'M') + cx(i) + ' ' + y(v); aberto = true; ultimo = i; });
        h += '<path d="' + d + '" fill="none" stroke="' + s.cor + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
        s.valores.forEach(function (v, i) { if (v != null) h += '<circle cx="' + cx(i) + '" cy="' + y(v) + '" r="4.5" fill="' + s.cor + '" stroke="#fff" stroke-width="2"/>'; });
        if (ultimo >= 0) h += '<text class="valor-grafico" x="' + cx(ultimo) + '" y="' + (y(s.valores[ultimo]) + (s.valores[ultimo - 1] > s.valores[ultimo] ? 19 : -9)) + '" text-anchor="middle">' + formato(s.valores[ultimo]) + '</text>';
      });
    } else {
      var w = Math.min(24, faixa * .6);
      g.rotulos.forEach(function (_, i) {
        var acumulado = 0, cheias = g.series.filter(function (s) { return s.valores[i] > 0; });
        cheias.forEach(function (s, k) {
          var v = s.valores[i], y0 = y(acumulado) - (k ? 2 : 0), y1 = y(acumulado + v), x = cx(i) - w / 2, topo = k === cheias.length - 1;
          var r = topo ? Math.min(4, Math.max(0, y0 - y1)) : 0;
          acumulado += v;
          h += '<path fill="' + s.cor + '" d="M' + x + ' ' + y0 + 'V' + (y1 + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'H' + (x + w - r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + y0 + 'z"/>';
        });
        if (!g.empilhado && somas[i] > 0 && n <= 13) h += '<text class="valor-grafico" x="' + cx(i) + '" y="' + (y(somas[i]) - 6) + '" text-anchor="middle">' + (g.curto || formato)(somas[i]) + '</text>';
      });
    }
    g.rotulos.forEach(function (_, i) { h += '<rect class="alvo" data-i="' + i + '" x="' + (ESQ + faixa * i) + '" y="' + TOPO + '" width="' + faixa + '" height="' + alto + '"/>'; });
    el.innerHTML = (g.series.length > 1 ? '<div class="legenda">' + g.series.map(function (s) { return '<span><i style="background:' + s.cor + '"></i>' + esc(s.nome) + '</span>'; }).join('') + '</div>' : '') +
      '<svg width="' + L + '" height="' + ALTURA + '" role="img" aria-label="' + esc(g.titulo) + '. Valores na tabela abaixo dos gráficos.">' + h + '</svg>';
    el.querySelectorAll('.alvo').forEach(function (a) {
      var i = +a.dataset.i;
      a.onpointerenter = a.onpointerdown = function () {
        var r = a.getBoundingClientRect();
        mostrarDica('<b>' + esc((g.dicas || g.rotulos)[i]) + '</b>' + g.series.map(function (s) {
          return '<div><i style="background:' + s.cor + '"></i>' + esc(s.nome) + ': ' + (s.valores[i] == null ? 'sem dados' : formato(s.valores[i])) + '</div>';
        }).join(''), r.left + r.width / 2, r.top + 20);
      };
      a.onpointerleave = esconderDica;
    });
  }
  return { desenhar: desenhar };
})();
