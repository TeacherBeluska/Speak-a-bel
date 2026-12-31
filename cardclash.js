// CARD CLASH: tela da partida e do resultado. Convite, sala, consulta ao banco e folha da pergunta são os do 1VS1 (duelo.js).
// Regras, baralho, sorteios e resultado ficam no banco (private.cartas_*); a carta do colega só chega aqui na revelação.
(function () {
  var mudo = false;
  try { mudo = localStorage.getItem('cardclash_mudo') === '1'; } catch (e) {}
  function q(s) { return quadro.querySelector(s); }

  // ---------- Montagem ----------
  function pessoa(p, classe, texto) {
    return '<section class="cc-lado n' + p.numero + ' ' + classe + '" aria-label="' + escapar(p.nome) + '"><canvas></canvas><div class="cc-nome"><span class="mao">' + escapar(p.nome) + '</span><span class="cc-estado">' + texto + '</span></div>' +
      '<div class="cc-trilhas"></div>' + (classe === 'cc-colega' ? '<div class="cc-maozinha" aria-hidden="true"></div>' : '') + '</section>';
  }
  function montar(d) {
    mostrar('partida' + d.id, 'cartas', pessoa(d.colega, 'cc-colega', '') +
      '<section class="cc-mesa" aria-label="Battle table"><div class="cc-lugar" data-n="' + d.eu.numero + '"></div><div class="cc-centro"><p class="cc-faixa"></p><div class="lapis-tempo" hidden><i></i></div>' +
      '<button class="botao-multi cc-confirmar" type="button" hidden>CONFIRM CARD</button></div><div class="cc-lugar" data-n="' + d.colega.numero + '"></div></section>' +
      pessoa(d.eu, 'cc-eu', 'YOU') + '<div class="cc-mao" role="group" aria-label="Your cards"></div><button class="cc-som" type="button"></button><div class="meio"></div>', function () {
        desenharAvatar(q('.cc-colega canvas'), d.colega.avatar); desenharAvatar(q('.cc-eu canvas'), d.eu.avatar);
        q('.cc-confirmar').onclick = confirmar;
        q('.cc-som').onclick = function () {
          mudo = Som.mudo = !mudo;
          try { localStorage.setItem('cardclash_mudo', mudo ? '1' : ''); } catch (e) {}
          if (mudo && window.speechSynthesis) speechSynthesis.cancel(); else Som.passo();
          botaoSom();
        };
        botaoSom();
      });
  }
  function botaoSom() {
    var b = q('.cc-som');
    b.setAttribute('aria-label', mudo ? 'Turn sounds on' : 'Turn sounds off');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#5b3a1e" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#5b3a1e"/>' + (mudo ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13"/>') + '</svg>';
  }

  // ---------- Desenho da situação ----------
  function trilhas(el, vitorias) {
    var chave = JSON.stringify(vitorias), t = Cartas.trilhas(vitorias);
    if (el.dataset.chave === chave) return;
    el.dataset.chave = chave;
    function linha(titulo, cartas, elementos) {
      return '<div class="cc-trilha"><small>' + titulo + '</small>' + cartas.map(function (c, i) { return c == null ? Cartas.vaga(elementos && Cartas.ELEMENTOS[i]) : Cartas.html(c, 'mini' + (c === vitorias[vitorias.length - 1] ? ' nova' : '')); }).join('') + '</div>';
    }
    el.innerHTML = linha('3 ELEMENTS', t.elementos, true) + '<b class="cc-ou">OR</b>' + linha('1 ELEMENT, 3 COLORS', t.cores);
  }
  function lugar(n, html) { q('.cc-lugar[data-n="' + n + '"]').innerHTML = html; }
  function fechada(c) { return '<div class="cc-vira"><div class="cc-face">' + Cartas.verso() + '</div><div class="cc-face cc-frente">' + (c == null ? '' : Cartas.html(c)) + '</div></div>'; }
  function vitorias(d, v) { trilhas(q('.cc-colega .cc-trilhas'), v[d.colega.numero - 1]); trilhas(q('.cc-eu .cc-trilhas'), v[d.eu.numero - 1]); }

  function pintar(d) {
    var p = d.partida, k = p.cartas, livre = k.fase === 'escolha', mao = q('.cc-mao');
    vitorias(d, p.estado.vitorias);
    q('.cc-colega').classList.toggle('fora', !!p.colega_ausente);
    q('.cc-colega').classList.toggle('pronto', k.colega_pronto); q('.cc-eu').classList.toggle('pronto', k.fase === 'pronta');
    q('.cc-colega .cc-estado').textContent = p.colega_ausente ? 'LOST THE CONNECTION. WAITING...' : k.colega_pronto ? 'READY!' : 'THINKING...';
    // Na mão, a carta já confirmada sai e aparece fechada na mesa.
    var resta = k.colega_mao - (k.colega_pronto ? 1 : 0), m = q('.cc-maozinha');
    if (m.children.length !== resta) m.innerHTML = Array(resta + 1).join(Cartas.verso());
    if (mesa.fechadas !== k.fase + k.colega_pronto + k.ordem) {
      mesa.fechadas = k.fase + k.colega_pronto + k.ordem;
      lugar(d.eu.numero, k.fase === 'pronta' ? fechada(k.escolha) : ''); lugar(d.colega.numero, k.colega_pronto ? fechada(null) : '');
    }
    var cartas = k.mao.filter(function (c) { return c !== k.escolha; }), chave = cartas.join() + livre;
    if (!livre) mesa.escolhida = null;
    if (mao.dataset.chave !== chave) {
      mao.dataset.chave = chave;
      mao.innerHTML = cartas.map(function (c, i) { return '<button type="button" data-c="' + c + '" class="cc-carta' + (mesa.vistas.indexOf(c) < 0 ? ' nova' : '') + '" style="--i:' + i + '" aria-pressed="false"' + (livre ? '' : ' disabled') + '>' + Cartas.html(c) + '</button>'; }).join('');
      if (cartas.some(function (c) { return mesa.vistas.indexOf(c) < 0; })) Som.papel();
      mesa.vistas = k.mao;
      mao.querySelectorAll('button').forEach(function (b) { b.onclick = function () { Som.passo(); mesa.escolhida = +b.dataset.c; marcar(); }; });
    }
    marcar();
    q('.cc-confirmar').hidden = !livre;
    q('.cc-faixa').innerHTML = (k.fase === 'pergunta' ? 'Answer the question to choose your card!' : livre ? 'Choose a card!' : k.sorteada ? 'The magic book picked a card for you!' : 'Card confirmed!') +
      '<small>Round ' + p.rodada + (k.fase === 'pronta' ? ' · Waiting for ' + escapar(d.colega.nome) + '...' : '') + '</small>';
    relogio(livre, k);
  }
  function marcar() {
    quadro.querySelectorAll('.cc-carta').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.c === mesa.escolhida); });
    q('.cc-confirmar').disabled = mesa.escolhida == null || mesa.enviando;
  }
  function relogio(livre, k) {
    var barra = q('.cc-centro .lapis-tempo'), fim = performance.now() + k.prazo_ms;
    clearInterval(mesa.tempo);
    barra.hidden = !livre;
    if (!livre) return;
    function andar() { barra.firstChild.style.width = Math.max(0, Math.min(1, (fim - performance.now()) / (k.tempo_s * 1000))) * 100 + '%'; }
    andar(); mesa.tempo = setInterval(andar, 200);
  }
  function confirmar() {
    var c = mesa.escolhida, m = mesa;
    if (c == null || m.enviando) return;
    m.enviando = true; marcar(); Som.vez();
    responderBanco('cartas_confirmar', { p_duelo: estado.duelo.id, p_ordem: estado.duelo.partida.cartas.ordem, p_carta: c }).then(function () {
      m.enviando = false; // sem resposta do banco (rede): o botão volta a funcionar
      if (mesa === m && !m.animando) marcar();
    });
  }

  // ---------- Revelação: as duas cartas viram juntas ----------
  function revelar(ev, d) {
    var eu = d.eu.numero, ganhou = ev.venceu, empate = !ganhou, a = ev.cartas[ganhou === 2 ? 1 : 0], b = ev.cartas[ganhou === 2 ? 0 : 1];
    clearInterval(mesa.tempo);
    q('.cc-confirmar').hidden = q('.cc-centro .lapis-tempo').hidden = true;
    q('.cc-faixa').innerHTML = 'Ready...<small>Round ' + ev.rodada + '</small>';
    [1, 2].forEach(function (n) { lugar(n, fechada(ev.cartas[n - 1])); });
    q('.cc-colega').classList.add('pronto'); q('.cc-colega .cc-estado').textContent = 'READY!';
    var minha = q('.cc-carta[data-c="' + ev.cartas[eu - 1] + '"]');
    if (minha) minha.style.visibility = 'hidden';
    if (q('.cc-maozinha').children.length > 4) q('.cc-maozinha').lastChild.remove();
    return esperar(700).then(function () {
      Som.virar();
      quadro.querySelectorAll('.cc-vira').forEach(function (v) { v.classList.add('aberta'); });
      return esperar(1100);
    }).then(function () {
      (empate ? Som.empate : ganhou === eu ? Som.certo : Som.errado)();
      [1, 2].forEach(function (n) { q('.cc-lugar[data-n="' + n + '"]').classList.add(empate ? 'empate' : n === ganhou ? 'venceu' : 'perdeu'); });
      q('.cc-faixa').innerHTML = '<b class="mao">' + (empate ? "It's a tie!" : ganhou === eu ? 'You win the round!' : escapar(d.colega.nome) + ' wins the round!') + '</b>' + Cartas.motivo(a, b, empate) +
        (ev.sorteadas[2 - eu] ? '<small>' + escapar(d.colega.nome) + '\'s card was picked by the magic book.</small>' : '');
      return esperar(2600);
    }).then(function () {
      vitorias(d, d.partida.estado.vitorias);
      return esperar(d.status === 'concluido' ? 1200 : 500);
    }).then(function () {
      quadro.querySelectorAll('.cc-lugar').forEach(function (l) { l.className = 'cc-lugar'; l.innerHTML = ''; });
      mesa.fechadas = null;
    });
  }

  // ---------- Andamento ----------
  function ocupar(acao) {
    var m = mesa;
    m.animando = true;
    acao().then(function () { if (mesa !== m) return; m.animando = false; desenhar(); });
  }
  function partida(d) {
    var p = d.partida, k = p.cartas;
    Som.mudo = mudo;
    if (!mesa || mesa.id !== d.id) {
      if (d.status === 'concluido') { resultado(d); return; }
      mesa = { id: d.id, vista: p.versao, ordem: 0, respondida: k.ultima ? k.ultima.ordem : 0, vistas: [], animando: false };
      montar(d);
      if (!p.versao && p.libera_ms > 800) { pintar(d); ocupar(function () { return contar(p.libera_ms); }); }
    }
    if (mesa.animando) return;
    if (k.ultima && k.ultima.ordem > mesa.respondida) { // primeiro, o retorno da pergunta
      mesa.respondida = k.ultima.ordem;
      if (mesa.folha && mesa.ordem === k.ultima.ordem) { ocupar(function () { return retornoPergunta(k.ultima.certa, k.ultima); }); return; }
    }
    if (p.versao > mesa.vista) { mesa.vista = p.versao; fecharPergunta(); ocupar(function () { return revelar(p.evento, d); }); return; }
    if (d.status === 'concluido') { resultado(d); return; }
    pintar(d);
    if (k.fase !== 'pergunta') { fecharPergunta(); return; }
    if (mesa.ordem === k.ordem) return;
    // A pergunta abre no horário marcado pelo banco, igual para os dois.
    if (p.libera_ms > 150) { clearTimeout(mesa.espera); mesa.espera = setTimeout(atualizar, p.libera_ms); return; }
    abrirPergunta({ id: d.id, jogo: d.jogo, partida: { pergunta: k.pergunta, ordem: k.ordem, prazo_ms: k.prazo_ms, tempo_s: k.tempo_s } });
  }
  function contar(ms) {
    var fim = performance.now() + ms, b = bilhete('');
    return new Promise(function (pronto) {
      (function passo() {
        var falta = Math.ceil((fim - performance.now()) / 1000);
        if (falta <= 0 || !b.isConnected) { b.remove(); if (estado.duelo && estado.duelo.partida) estado.duelo.partida.libera_ms = 0; pronto(); return; }
        b.innerHTML = '<span class="mao" style="font-size: 3cqw">Get ready!</span><br><b class="contagem mao" style="font-size: 8cqw">' + falta + '</b>';
        setTimeout(passo, 120);
      })();
    });
  }

  // ---------- Resultado ----------
  var COMBINACAO = { elements: 'ROCK, PAPER and SCISSORS!', colors: 'Same element, three colors!' };
  function resultado(d) {
    var venci = d.vencedor === 'eu', empate = d.vencedor === 'empate', dono = venci || empate ? d.eu : d.colega, f = d.partida.estado.final;
    mesa = null;
    mostrar('resultado' + d.id, 'cc-fim', '<h1 class="mao titulo-fim">' + (venci ? 'WINNER!' : empate ? "IT'S A DRAW!" : 'GOOD TRY!') + '</h1>' +
      '<div class="cc-final"><div class="jogador n' + dono.numero + '"><canvas></canvas><span class="mao">' + escapar(dono.nome) + '</span>' + (empate ? '' : '<img class="premio-fim" src="imagens/multiplayer/trofeu.webp" alt="">') + '</div>' +
      (f ? '<div><p>' + (venci ? 'Your winning cards: ' : escapar(d.colega.nome) + '\'s winning cards: ') + '<br>' + COMBINACAO[f.tipo] + '</p><div class="cc-trio">' + f.cartas.map(function (c) { return Cartas.html(c); }).join('') + '</div></div>'
        : '<p>' + (d.colega.abandonou ? escapar(d.colega.nome) + ' left the match.' : 'No more cards in the book!') + '</p>') + '</div>' +
      '<p>Rounds: ' + d.eu.jogadas + ' · Correct answers: ' + d.eu.acertos + (d.soma ? ' · Ranking: +' + d.eu.pontos + ' points!' : '') + '</p>' +
      '<p class="cc-aviso" role="status"></p><div class="linha"><button class="botao-multi" type="button" data-de-novo>PLAY AGAIN</button><button class="botao-multi claro" type="button" data-sair>RETURN TO MULTIPLAYER</button></div>',
      function () {
        desenharAvatar(q('canvas'), dono.avatar);
        q('[data-sair]').onclick = sair;
        q('[data-de-novo]').onclick = function () { this.disabled = true; agir('duelo_revanche', { p_duelo: d.id }); };
        if (!venci) { Som.fim(); return; }
        Som.vitoria();
        for (var i = 0, h = ''; i < 34; i++) h += '<i class="confete-papel' + (i % 3 ? '' : ' e') + '" style="left:' + Math.random() * 100 + '%;background:' + ['#f08ca6', '#ffd34a', '#8fcf8a', '#8dbcf5', '#e0a8ef'][i % 5] + ';--x:' + (Math.random() * 16 - 8) + 'cqw;--g:' + (Math.random() * 900 - 450) + 'deg;animation-delay:' + Math.random() * 1.6 + 's"></i>';
        quadro.insertAdjacentHTML('beforeend', h);
        setTimeout(function () { quadro.querySelectorAll('.confete-papel').forEach(function (c) { c.remove(); }); }, 5200);
      });
    // A partida nova só começa quando os dois apertam PLAY AGAIN.
    var foi = d.colega.saiu || d.colega.abandonou || d.partida.colega_ausente, noAr = estado.jogos.some(function (j) { return j.id === d.jogo; }), nome = d.colega.nome;
    q('[data-de-novo]').disabled = d.eu.revanche || foi || !noAr;
    q('.cc-aviso').textContent = !noAr ? 'The Card Clash event is over. Thanks for playing!' : foi ? nome + ' is not here anymore.' : d.eu.revanche ? 'Waiting for ' + nome + '...' : d.colega.revanche ? nome + ' wants to play again!' : '';
  }

  JOGOS_DUELO.cardclash = {
    partida: partida, responder: 'cartas_responder',
    capa: function () {
      function carta(cor, elemento, x, y, giro) { return ['moldura_' + cor, 'ilustracao_' + elemento].map(function (n) { return '<image href="' + Cartas.PASTA + n + '.webp" x="' + x + '" y="' + y + '" width="190" height="266" transform="rotate(' + giro + ' ' + (x + 95) + ' ' + (y + 133) + ')"/>'; }).join(''); }
      return svgDe('<image href="' + Cartas.PASTA + 'mesa.webp" x="0" y="250" width="520" height="166"/>' + carta('blue', 'paper', 24, 92, -14) + carta('yellow', 'scissors', 306, 92, 14) + carta('red', 'rock', 165, 50, 0));
    }
  };
})();
