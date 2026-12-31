// WHACK-A-MOLE: acertar, no tempo da partida, só as toupeiras cuja palavra é da categoria da placa.
// Chamado por niveis.html (gMole). A configuração vem do banco (mole_dados), que também refaz a conta dos
// pontos, das moedas e do aproveitamento ao concluir a partida (concluir_partida).
var WhackAMole = (function () {
  var DIR = 'imagens/mole/';
  // Buracos em 3 fileiras (3, 4 e 3), em % da largura da cena: [x, y do chão].
  var BURACOS = [[24, 28.5], [50, 30.5], [76, 28.5], [11, 38], [37, 39], [63, 39], [89, 38], [24, 47.5], [50, 48], [76, 47.5]];
  // Toupeira com o balão: 18 de largura e 19,5 de altura. Dois buracos mais próximos do que isso nunca ficam ocupados juntos.
  var LARGURA = 18, ALTURA = 19.5;
  var MAX_JUNTAS = 3, MAX_BARRIS = 3; // no máximo 3 barris de cada tipo por partida (o banco aplica o mesmo limite às moedas)
  var MIN_CATEGORIA = 4;              // palavras necessárias para uma categoria virar placa
  var NOMES = { color: 'COLORS', colour: 'COLORS', number: 'NUMBERS', shape: 'SHAPES', family: 'FAMILY MEMBERS', 'family member': 'FAMILY MEMBERS' };
  var IMAGENS = ['ceu', 'morro1', 'morro2', 'cacto1', 'cacto3', 'poste', 'placa', 'buraco1', 'buraco2', 'balao_esquerda', 'balao_direita', 'acerto', 'erro',
    'explosao1', 'explosao2', 'destrocos', 'barril_moeda', 'barril_tempo', 'barril_explosao', 'maos',
    'toupeira1', 'toupeira1_acerto1', 'toupeira1_acerto2', 'toupeira2', 'toupeira2_acerto1', 'toupeira2_acerto2', 'toupeira3', 'toupeira3_acerto1', 'toupeira3_acerto2'];

  function img(nome, classe) { return '<img class="' + (classe || '') + '" src="' + DIR + nome + '.webp" alt="" draggable="false">'; }
  function categoria(p) { return String(p.cat || '').trim().toLowerCase().replace(/s$/, ''); }
  function nomePlaca(cat) {
    return NOMES[cat] || (/[^aeiou]y$/.test(cat) ? cat.slice(0, -1) + 'ies' : cat + 's').toUpperCase();
  }
  // Palavra do balão: a palavra-chave, quando o vocabulário é uma frase ("This is my dad" = dad).
  function palavra(p) { return (p.k || p.w).toUpperCase(); }

  // Placa: categoria do próprio nível; se ele não tiver nenhuma com palavras suficientes, uma dos níveis anteriores.
  // Respostas erradas: outras categorias do nível, completadas com as dos níveis anteriores.
  function montar(itens, anteriores, sortear) {
    var todas = itens.concat(anteriores).filter(categoria);
    function categorias(lista) {
      var n = {};
      lista.filter(categoria).forEach(function (p) { (n[categoria(p)] = n[categoria(p)] || {})[palavra(p)] = 1; });
      return Object.keys(n).filter(function (c) {
        return Object.keys(n[c]).length >= MIN_CATEGORIA && todas.some(function (p) { return categoria(p) !== c; });
      });
    }
    var opcoes = categorias(itens);
    if (!opcoes.length) opcoes = categorias(anteriores);
    if (!opcoes.length) return null;
    var alvo = sortear(opcoes)[0];
    function unicas(lista) {
      var v = {};
      return lista.filter(function (p) { var w = palavra(p); if (v[w]) return false; v[w] = 1; return true; });
    }
    var doNivel = itens.filter(function (p) { return categoria(p) === alvo; });
    var certas = unicas(doNivel.length ? doNivel : anteriores.filter(function (p) { return categoria(p) === alvo; }));
    var textos = certas.map(palavra);
    function erradas(lista) { return unicas(lista.filter(function (p) { return categoria(p) && categoria(p) !== alvo && textos.indexOf(palavra(p)) < 0; })); }
    var e = erradas(itens);
    if (e.length < MIN_CATEGORIA) e = erradas(todas);
    return e.length ? { alvo: alvo, certas: certas, erradas: e } : null;
  }

  // Mesma conta do banco (concluir_partida).
  function pontos(cfg, maxima, certas, erros) {
    var p = Math.round(maxima * certas / cfg.meta_acertos) - (cfg.penalidade === 'pontos' ? cfg.penalidade_pontos * erros : 0);
    return Math.max(0, Math.min(erros ? maxima - 1 : maxima, p));
  }

  function carregarImagens(conteudo) {
    var tudo = Promise.all(IMAGENS.map(function (n) { return DIR + n + '.webp'; }).concat(conteudo).map(function (src) {
      return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = ok; i.src = src; });
    }));
    return Promise.race([tudo, new Promise(function (ok) { setTimeout(ok, 4000); })]);
  }

  // f: funções de niveis.html (shuffle, later, every, speak, ding, buzz, tone, pic). dados: resposta de mole_dados.
  // done(aproveitamento, revisão, resumo)
  function jogar(el, done, itens, dados, f) {
    var cfg = dados.config, jogo = montar(itens, dados.anteriores, f.shuffle);
    if (!jogo) { el.innerHTML = '<p class="how">This game is not ready yet.</p>'; return; }
    var placa = nomePlaca(jogo.alvo);
    el.classList.add('mole-area');
    el.innerHTML = '<div class="mole-cena">' +
      '<img class="mole-colina" src="' + DIR + 'morro1.webp" alt="" style="left:-30cqw"><img class="mole-colina" src="' + DIR + 'morro1.webp" alt="" style="right:-30cqw">' +
      '<img class="mole-cacto" src="' + DIR + 'cacto3.webp" alt="" style="left:-.5cqw"><img class="mole-cacto" src="' + DIR + 'cacto1.webp" alt="" style="right:-.5cqw">' +
      img('morro2', 'mole-morro') +
      '<div class="mole-placa">' + img('poste', 'mole-poste') + '<div class="mole-tabua"><span>HIT MOLES THAT ARE:</span><b>' + placa + '</b></div></div>' +
      '<div class="mole-etiqueta mole-tempo" role="timer"></div><div class="mole-etiqueta mole-pontos"></div>' +
      BURACOS.map(function (b, i) {
        return '<div class="mole-buraco" data-b="' + i + '" style="left:' + b[0] + 'cqw;top:' + b[1] + 'cqw;z-index:' + Math.round(b[1]) + '">' +
          img('buraco1', 'mole-tras') + '<div class="mole-toca"></div>' + img('buraco2', 'mole-frente') + '</div>';
      }).join('') + '</div>';
    var cena = el.querySelector('.mole-cena'), relogio = el.querySelector('.mole-tempo'), placar = el.querySelector('.mole-pontos');
    var tabua = el.querySelector('.mole-tabua b');
    if (placa.length > 13) tabua.style.fontSize = (3.7 * 13 / placa.length) + 'cqw';

    var certas = 0, erros = 0, moedas = 0, tempoExtra = 0, vidas = cfg.vidas;
    var barris = { moeda: 0, tempo: 0 }, desdeBarril = 0;
    var ocupados = {};  // buraco -> toupeira visível
    var bolsa = [], ultimas = [], revisao = [], fimEm, proxima, comecou, acabou = false;

    function restante() { return fimEm - performance.now(); }
    function mostrarTempo() {
      var s = Math.max(0, Math.ceil(restante() / 1000));
      relogio.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
      relogio.classList.toggle('fim', s <= 10);
    }
    function mostrarPlacar() {
      placar.innerHTML = (cfg.penalidade === 'vida' ? '<i class="vida">' + '♥'.repeat(vidas) + '</i>' : '') +
        '<i class="certo">✓ ' + certas + '</i><i>★ ' + pontos(cfg, dados.maxima, certas, erros) + '</i>';
    }
    function ganho(buraco, html, classe) {
      var d = document.createElement('div');
      d.className = 'mole-ganho ' + (classe || ''); d.innerHTML = html;
      // Nas pontas, a mensagem anda para dentro da cena, para não ser cortada.
      var x = BURACOS[+buraco.dataset.b][0]; d.style.left = (Math.min(84, Math.max(16, x)) - x) + 'cqw';
      buraco.appendChild(d); buraco.style.zIndex = 70;
      f.later(function () { d.remove(); buraco.style.zIndex = Math.round(BURACOS[+buraco.dataset.b][1]); }, 1200);
    }
    function efeito(buraco, nome, classe, ms) {
      buraco.insertAdjacentHTML('beforeend', img(nome, classe));
      var i = buraco.lastElementChild;
      f.later(function () { i.remove(); }, ms);
    }

    function livres() {
      return BURACOS.map(function (_, i) { return i; }).filter(function (i) {
        return Object.keys(ocupados).every(function (o) {
          return Math.abs(BURACOS[i][0] - BURACOS[o][0]) >= LARGURA || Math.abs(BURACOS[i][1] - BURACOS[o][1]) >= ALTURA;
        });
      });
    }
    // Certas e erradas em ordem aleatória, 3 de cada a cada 6; sem repetir uma das últimas palavras mostradas.
    function sortearPalavra() {
      if (!bolsa.length) bolsa = f.shuffle([true, true, true, false, false, false]);
      var certa = bolsa.pop(), lista = certa ? jogo.certas : jogo.erradas;
      var novas = lista.filter(function (p) { return ultimas.indexOf(palavra(p)) < 0; });
      var p = f.shuffle(novas.length ? novas : lista)[0];
      ultimas = ultimas.concat(palavra(p)).slice(-3);
      return { certa: certa, p: p };
    }
    function sortearBarril() {
      if (++desdeBarril < 5 || Math.random() * 100 >= cfg.chance_bonus) return null;
      var tipos = ['moeda', 'tempo'].filter(function (t) { return barris[t] < MAX_BARRIS && (t !== 'moeda' || cfg.bonus_moedas > 0); });
      if (!tipos.length) return null;
      var t = f.shuffle(tipos)[0];
      barris[t]++; desdeBarril = 0;
      return t;
    }

    function aparecer(visivel) {
      var vagos = livres();
      if (!vagos.length) return;
      var i = f.shuffle(vagos)[0], buraco = cena.querySelector('[data-b="' + i + '"]'), toca = buraco.querySelector('.mole-toca');
      var m = { buraco: buraco, toca: toca, i: i, viva: true, barril: sortearBarril(), n: 1 + Math.floor(Math.random() * 3) };
      if (!m.barril) { var s = sortearPalavra(); m.certa = s.certa; m.p = s.p; }
      ocupados[i] = m;
      toca.className = 'mole-toca' + (m.barril ? ' barril' : '');
      toca.innerHTML = img(m.barril ? 'barril_' + m.barril : 'toupeira' + m.n);
      toca.offsetWidth; toca.classList.add('fora');
      var rotulo = m.barril ? (m.barril === 'moeda' ? 'Coin barrel' : 'Time barrel') : palavra(m.p);
      if (!m.barril) buraco.insertAdjacentHTML('beforeend', '<div class="mole-balao ' + (m.n === 2 ? 'direita' : 'esquerda') + '">' + f.pic(m.p) +
        '<b style="font-size:' + Math.min(2.9, 24 / rotulo.length).toFixed(2) + 'cqw">' + rotulo + '</b></div>');
      var alvo = document.createElement('button');
      alvo.type = 'button'; alvo.className = 'mole-alvo' + (m.barril ? ' barril' : ''); alvo.setAttribute('aria-label', rotulo);
      alvo.onpointerdown = function (e) { e.preventDefault(); bater(m); };
      alvo.onclick = function () { bater(m); }; // teclado; depois de um toque a toupeira já não está viva
      buraco.appendChild(alvo);
      f.later(function () { if (m.viva) { tirar(m); descer(m, 0); } }, visivel);
    }
    // Fim da toupeira: some o balão e a área de clique na mesma hora, então nenhum clique conta duas vezes.
    function tirar(m) {
      m.viva = false;
      m.buraco.querySelectorAll('.mole-balao, .mole-alvo').forEach(function (x) { x.remove(); });
    }
    function descer(m, espera) {
      f.later(function () {
        m.toca.classList.add('descendo'); m.toca.classList.remove('fora');
        f.later(function () { m.toca.innerHTML = ''; delete ocupados[m.i]; }, 200);
      }, espera);
    }
    function trocar(m, nome) { m.toca.firstElementChild.src = DIR + nome + '.webp'; }

    function bater(m) {
      if (!m.viva || acabou) return;
      tirar(m);
      if (m.barril) {
        Registro.resposta('bonus_' + m.barril, 'bonus', 'bonus', true);
        trocar(m, 'barril_explosao'); efeito(m.buraco, 'destrocos', 'mole-destrocos', 600);
        f.later(function () { trocar(m, 'maos'); }, 300);
        [880, 1174.7, 1568].forEach(function (hz, k) { f.tone(hz, k * .09, .3, 'triangle', .18); });
        if (m.barril === 'moeda') { moedas += cfg.bonus_moedas; ganho(m.buraco, '+' + cfg.bonus_moedas + ' <i class="coin"></i>'); }
        else { tempoExtra += cfg.bonus_tempo_s; fimEm += cfg.bonus_tempo_s * 1000; mostrarTempo(); ganho(m.buraco, '+' + cfg.bonus_tempo_s + ' SECONDS', 'tempo'); }
        descer(m, 550);
        return;
      }
      var w = palavra(m.p);
      Registro.resposta(placa + ' | ' + w, nomePlaca(categoria(m.p)), placa, m.certa);
      trocar(m, 'toupeira' + m.n + '_acerto1');
      f.later(function () { trocar(m, 'toupeira' + m.n + '_acerto2'); }, 160);
      if (m.certa) {
        certas++; f.ding(); f.speak(m.p.k || m.p.w);
        efeito(m.buraco, 'acerto', 'mole-marca', 500);
        efeito(m.buraco, 'explosao1', 'mole-raio', 200);
        f.later(function () { efeito(m.buraco, 'explosao2', 'mole-raio', 200); }, 200);
      } else {
        erros++; f.buzz();
        efeito(m.buraco, 'erro', 'mole-marca', 500);
        if (!revisao.some(function (r) { return r.say === (m.p.k || m.p.w); }) && revisao.length < 6)
          revisao.push({ q: f.pic(m.p), a: '<b>' + w + '</b> (' + nomePlaca(categoria(m.p)) + ')', say: m.p.k || m.p.w });
        if (cfg.penalidade === 'pontos') ganho(m.buraco, '-' + cfg.penalidade_pontos + ' ★', 'ruim');
        else if (cfg.penalidade === 'tempo') { fimEm -= cfg.penalidade_s * 1000; mostrarTempo(); ganho(m.buraco, '-' + cfg.penalidade_s + ' SECONDS', 'ruim'); }
        else { vidas--; ganho(m.buraco, '-1 ♥', 'ruim'); }
      }
      mostrarPlacar();
      descer(m, 380);
      if (cfg.penalidade === 'vida' && vidas <= 0) terminar();
    }

    function terminar() {
      if (acabou) return;
      acabou = true;
      Object.keys(ocupados).forEach(function (i) { if (ocupados[i].viva) { tirar(ocupados[i]); descer(ocupados[i], 0); } });
      cena.insertAdjacentHTML('beforeend', '<div class="mole-fim">' + (restante() > 0 ? 'GAME OVER' : "TIME'S UP!") + '</div>');
      f.later(function () {
        done(certas / Math.max(cfg.meta_acertos, certas + erros), revisao, { certas: certas, erros: erros, moedas: moedas, tempo: tempoExtra });
      }, 1300);
    }

    fimEm = performance.now() + cfg.duracao_s * 1000; mostrarTempo(); mostrarPlacar();
    var fotos = jogo.certas.concat(jogo.erradas).map(function (p) { return (/src="([^"]+)"/.exec(f.pic(p)) || [])[1]; }).filter(Boolean);
    // O tempo só começa a contar com as imagens carregadas e depois de um instante para ler a placa.
    // Tudo roda em f.every/f.later: se a criança sair, niveis.html cancela os dois e nada continua tocando.
    var pronto = false;
    carregarImagens(fotos).then(function () { pronto = true; });
    f.every(function () {
      if (!pronto || acabou) return;
      var agora = performance.now();
      if (!comecou) {
        f.speak('Hit moles that are ' + placa.toLowerCase());
        comecou = proxima = agora + 1500; fimEm = comecou + cfg.duracao_s * 1000;
      }
      if (agora < comecou) return;
      mostrarTempo();
      if (restante() <= 0) { terminar(); return; }
      if (agora < proxima || Object.keys(ocupados).length >= MAX_JUNTAS) return;
      // Fica mais rápido ao longo da partida: de 3,8 s para 2,6 s visível e de 1,2 s para 0,8 s entre toupeiras (com variação).
      var t = Math.min(1, (agora - comecou) / (cfg.duracao_s * 1000));
      aparecer((3800 - 1200 * t) * (.9 + Math.random() * .2));
      proxima = agora + (1200 - 400 * t) * (.7 + Math.random() * .6);
    }, 80);
  }

  return { jogar: jogar, montar: montar, pontos: pontos };
})();
