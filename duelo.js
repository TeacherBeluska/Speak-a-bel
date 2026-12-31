// Modo 1VS1: escolher o jogo e o colega, convite, sala, partida e resultado. A situação vem sempre do banco (duelo_estado):
// consulta a cada 2 s e, durante a partida, também assim que o colega age (aviso por canal do Supabase, sem dados do jogo).
// Os tabuleiros ficam em duelo-jogos.js.
var POR_VEZ = 8, primeiro = 0, estado = null, tela = '', buscando = false, saindo = false, aviso = '', escolhido = null;
var quadro = document.getElementById('duelo'), janela = document.getElementById('janela');
document.body.insertAdjacentHTML('beforeend', DEFS);

// Mostra uma tela só quando o conteúdo mudou, para não atrapalhar quem está clicando.
function mostrar(chave, classe, html, depois) {
  if (tela === chave) return;
  tela = chave;
  quadro.className = 'duelo ' + classe;
  quadro.innerHTML = html;
  if (depois) depois();
  quadro.querySelectorAll('span.mao').forEach(caber);
}
function chamar(funcao, args) {
  return sbAluno.rpc(funcao, args).then(function (r) { if (r.error) throw r.error; return r.data; })
    .catch(function (e) { console.warn('1VS1:', funcao, e); });
}
function agir(funcao, args) { return chamar(funcao, args).then(function (r) { avisarColega(); atualizar(); return r; }); }
function jogador(p, classe, texto) {
  return '<div class="jogador ' + classe + '"><canvas></canvas><span class="mao">' + escapar(p.nome) + '</span><span class="estado">' + texto + '</span></div>';
}
function avatares(d) {
  var c = quadro.querySelectorAll('.jogador canvas');
  desenharAvatar(c[0], d.eu.avatar); desenharAvatar(c[1], d.colega.avatar);
}
function ligar(seletor, acao) { var b = quadro.querySelector(seletor); if (b) b.onclick = function () { b.disabled = true; acao(); }; }
function falar(t) {
  if (Som.mudo) return;
  try { var u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = .85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
}

// Canal da partida: só um "mudou"; quem recebe consulta o banco. Sem o canal, vale a consulta periódica.
var canal = null, canalDe = null;
function ligarCanal(id) {
  if (canalDe === id) return;
  try {
    if (canal) sbAluno.removeChannel(canal);
    canal = id ? sbAluno.channel('duelo-' + id).on('broadcast', { event: 'mudou' }, atualizar) : null;
    if (canal) canal.subscribe();
  } catch (e) { canal = null; }
  canalDe = id;
}
function avisarColega() { try { if (canal) canal.send({ type: 'broadcast', event: 'mudou', payload: {} }); } catch (e) {} }

// ---------- Antes da partida ----------
function telaJogos(e) {
  mostrar('jogos' + aviso + JSON.stringify(e.jogos), 'no-topo', '<h1 class="mao"><img src="imagens/multiplayer/megafone.webp" alt="">1 VS 1</h1><p>' + escapar(aviso || 'Choose a game!') + '</p><div class="capas">' +
    e.jogos.filter(function (j) { return JOGOS_DUELO[j.id]; }).map(function (j) {
      return '<button class="capa" type="button" data-jogo="' + j.id + '"' + (j.tem_perguntas ? '' : ' disabled') + '>' + JOGOS_DUELO[j.id].capa() + '<span class="mao">' + escapar(j.tem_perguntas ? j.nome : 'Coming soon!') + '</span>' + (j.evento ? '<b class="selo-evento">EVENT!</b>' : '') + '</button>';
    }).join('') + '</div>',
    function () { quadro.querySelectorAll('.capa').forEach(function (b) { b.onclick = function () { Som.papel(); escolhido = b.dataset.jogo; primeiro = 0; aviso = ''; desenhar(); }; }); });
}
function telaColegas(e) {
  var lista = e.colegas, jogo = e.jogos.filter(function (j) { return j.id === escolhido; })[0];
  if (!jogo) { escolhido = null; telaJogos(e); return; } // evento encerrado enquanto o aluno escolhia o colega
  if (primeiro >= lista.length) primeiro = 0;
  mostrar('colegas' + escolhido + primeiro + aviso + JSON.stringify(lista), 'no-topo', '<h1 class="mao">' + escapar(jogo.nome) + '</h1>' +
    '<p>' + escapar(aviso || (lista.length ? 'Choose a classmate to play with!' : 'Waiting for classmates... Ask a friend to open 1VS1!')) + '</p>' +
    '<div class="colegas">' + lista.slice(primeiro, primeiro + POR_VEZ).map(function (c, i) {
      return '<button class="colega" type="button" data-i="' + (primeiro + i) + '"' + (c.ocupado ? ' disabled' : '') + '><canvas></canvas><span class="mao">' + escapar(c.nome) + '</span></button>';
    }).join('') + '</div><div class="linha"><button class="botao-multi claro" type="button" data-trocar>CHANGE GAME</button>' +
    (lista.length > POR_VEZ ? '<button class="botao-multi claro" type="button" data-mais>MORE CLASSMATES</button>' : '') + '</div>',
    function () {
      quadro.querySelectorAll('.colega').forEach(function (b) {
        var c = lista[b.dataset.i];
        desenharAvatar(b.querySelector('canvas'), c.avatar);
        b.onclick = function () {
          b.disabled = true;
          agir('duelo_convidar', { p_colega: c.id, p_jogo: escolhido }).then(function (r) { avisar(r && r.ok ? '' : c.nome + ' is not available now. Try another classmate!'); });
        };
      });
      ligar('[data-trocar]', function () { escolhido = null; desenhar(); });
      ligar('[data-mais]', function () { primeiro += POR_VEZ; desenhar(); });
    });
}
function avisar(texto) {
  aviso = texto;
  if (texto) setTimeout(function () { if (aviso === texto) { aviso = ''; desenhar(); } }, 5000);
  desenhar();
}
function telaConvite(d) {
  mostrar('convite' + d.id, '', '<h1 class="mao">' + (d.convidei ? 'Invitation sent!' : 'You have a challenge!') + '</h1>' +
    '<div class="versus">' + jogador(d.eu, '', 'YOU') + '<b class="mao">VS</b>' + jogador(d.colega, 'dois', '&nbsp;') + '</div>' +
    '<p>' + (d.convidei ? 'Waiting for ' + escapar(d.colega.nome) + ' to answer...' : escapar(d.colega.nome) + ' wants to play ' + escapar(d.jogo_nome) + ' with you!') + '</p>' +
    '<div class="linha">' + (d.convidei ? '<button class="botao-multi claro" type="button" data-nao>CANCEL</button>'
      : '<button class="botao-multi" type="button" data-sim>PLAY</button><button class="botao-multi claro" type="button" data-nao>NOT NOW</button>') + '</div>',
    function () {
      avatares(d);
      if (!d.convidei) Som.vez();
      ligar('[data-sim]', function () { agir('duelo_responder', { p_duelo: d.id, p_aceita: true }); });
      ligar('[data-nao]', function () { agir('duelo_sair', { p_duelo: d.id }); });
    });
}
function telaSala(d) {
  function pronto(p) { return p.pronto ? 'READY!' : 'NOT READY YET'; }
  mostrar('sala' + d.id + d.eu.pronto + d.colega.pronto, d.jogo === 'plinkoh' ? 'com-bola' : '', '<h1 class="mao">' + escapar(d.jogo_nome) + '</h1>' +
    '<div class="versus">' + jogador(d.eu, '', pronto(d.eu)) + '<b class="mao">VS</b>' + jogador(d.colega, 'dois', pronto(d.colega)) + '</div>' +
    (d.jogo === 'plinkoh' && !d.eu.pronto ? '<div class="escolha-bola" role="group" aria-label="Choose your ball"><b class="mao">Choose your ball!</b>' + BOLAS.map(function (n) { return '<button type="button" data-bola="' + n + '" aria-label="Ball ' + n + '"><img src="' + imagemBola(n) + '" alt=""></button>'; }).join('') + '</div>' : '') +
    '<p>' + (d.eu.pronto ? 'Waiting for ' + escapar(d.colega.nome) + '...' : 'Answer the questions to play. Are you ready?') + '</p>' +
    '<div class="linha">' + (d.eu.pronto ? '' : '<button class="botao-multi" type="button" data-pronto>I\'M READY</button>') + '<button class="botao-multi claro" type="button" data-nao>LEAVE THE ROOM</button></div>',
    function () {
      avatares(d);
      ligar('[data-pronto]', function () { agir('duelo_pronto', { p_duelo: d.id }); });
      ligar('[data-nao]', function () { agir('duelo_sair', { p_duelo: d.id }); });
      if (d.jogo !== 'plinkoh') return;
      quadro.querySelectorAll('.jogador').forEach(function (j) { j.insertAdjacentHTML('beforeend', '<img class="bola-sala" alt="">'); });
      quadro.querySelectorAll('[data-bola]').forEach(function (b) {
        b.onclick = function () { Som.passo(); marcarBolas(+b.dataset.bola, estado.duelo.colega.bola); agir('duelo_escolher_bola', { p_duelo: d.id, p_bola: +b.dataset.bola }); };
      });
    });
  if (d.jogo === 'plinkoh') marcarBolas(d.eu.bola, d.colega.bola);
}
// Bolinhas do PLINK OH (imagens/multiplayer/bolas): a escolhida por cada um aparece no cartão do jogador.
var BOLAS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
function marcarBolas(minha, dele) {
  var i = quadro.querySelectorAll('.bola-sala');
  i[0].src = imagemBola(minha); i[1].src = imagemBola(dele);
  quadro.querySelectorAll('[data-bola]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.bola === minha); });
}

// ---------- Partida ----------
// Mesa: tabuleiro montado; vista = versão já mostrada; as animações entram numa fila, e o estado mais novo é aplicado no fim.
var mesa = null;
function telaPartida(d) {
  var p = d.partida, jogo = JOGOS_DUELO[d.jogo];
  p.status = d.status;
  if (!mesa || mesa.id !== d.id) {
    if (d.status === 'concluido') { telaResultado(d); return; } // página aberta com a partida já encerrada
    var pessoas = {};
    pessoas[d.eu.numero] = d.eu; pessoas[d.colega.numero] = d.colega;
    mesa = { id: d.id, vista: p.versao, animando: false, ordem: 0, pessoas: pessoas };
    mostrar('partida' + d.id, 'partida', lado(d.eu, 'YOU') + '<div class="meio"><div class="faixa-jogo" id="faixa"></div><div class="tabuleiro" id="tabuleiro"></div></div>' + lado(d.colega, ''), function () {
      var c = quadro.querySelectorAll('.lado canvas');
      desenharAvatar(c[0], d.eu.avatar); desenharAvatar(c[1], d.colega.avatar);
    });
    mesa.jogo = jogo.criar(document.getElementById('tabuleiro'), p, function (casa) {
      responderBanco('duelo_jogar', { p_duelo: d.id, p_ordem: estado.duelo.partida.ordem, p_casa: casa });
    }, pessoas, function (n, pontos) { // placar que sobe durante a animação
      var b = quadro.querySelector('.lado.n' + n + ' .placar-lado b');
      if (b) { b.textContent = pontos; b.animate([{ scale: 1.3 }, { scale: 1 }], 180); }
    });
    // A primeira pergunta só aparece no horário marcado pelo banco, igual para os dois.
    if (!p.versao && p.libera_ms > 800) { mesa.animando = true; aplicar(d); contagem(d); }
  }
  if (mesa.animando) return;
  if (p.versao > mesa.vista) {
    mesa.vista = p.versao; mesa.animando = true;
    animar(p.evento, d).then(function () {
      if (!mesa || mesa.id !== d.id) return;
      mesa.animando = false;
      desenhar();
    });
    return;
  }
  if (d.status === 'concluido') { telaResultado(d); return; }
  aplicar(d);
}
function lado(p, texto) {
  return '<div class="lado n' + p.numero + '" data-n="' + p.numero + '"><canvas></canvas><span class="mao">' + escapar(p.nome) + '</span><div class="placar-lado"></div>' +
    '<span class="vez-etiqueta">' + (texto ? 'YOUR TURN!' : 'PLAYING...') + '</span></div>';
}
function aplicar(d) {
  var p = d.partida, jogo = JOGOS_DUELO[d.jogo];
  mesa.jogo.mostrar(p);
  quadro.querySelectorAll('.lado').forEach(function (l) {
    var n = +l.dataset.n;
    l.classList.toggle('vez', n === p.vez);
    l.classList.toggle('fora', n === d.colega.numero && !!p.colega_ausente);
    l.querySelector('.placar-lado').innerHTML = jogo.placar(p, n);
  });
  var texto = p.colega_ausente ? escapar(d.colega.nome) + ' lost the connection. Waiting...'
    : p.minha ? (p.fase === 'acao' ? jogo.acao : 'Your turn! Answer to play!') : escapar(d.colega.nome) + (p.fase === 'acao' ? ' is playing...' : ' is answering a question...');
  document.getElementById('faixa').innerHTML = texto + '<br><small>Round ' + p.rodada + (d.jogo === 'plinkoh' ? ' of ' + p.rodadas : '') + '</small>';
  if (mesa.animando) return;
  if (p.minha && p.pergunta) abrirPergunta(d); else fecharPergunta();
}
function contagem(d) {
  var inicio = performance.now() + d.partida.libera_ms, b = bilhete('');
  (function contar() {
    if (!mesa || mesa.id !== d.id) return;
    var falta = Math.ceil((inicio - performance.now()) / 1000);
    if (falta > 0) {
      b.innerHTML = '<span class="mao" style="font-size: 3cqw">' + escapar(d.partida.minha ? 'You start!' : d.colega.nome + ' starts!') + '</span><br><b class="contagem mao" style="font-size: 9cqw">' + falta + '</b>';
      setTimeout(contar, 120);
      return;
    }
    b.remove(); mesa.animando = false; desenhar();
  })();
}
function bilhete(html) {
  var b = document.createElement('div');
  b.className = 'bilhete'; b.innerHTML = html;
  quadro.querySelector('.meio').appendChild(b);
  return b;
}
function animar(ev, d) {
  var meu = ev.quem === d.eu.numero, nome = escapar(d.colega.nome), b;
  if (ev.tipo === 'acerto' || ev.tipo === 'erro' || ev.tipo === 'letra') {
    var certa = ev.tipo === 'acerto' || ev.certa;
    if (meu && mesa.folha) {
      return retornoPergunta(certa, ev).then(function () { return ev.tipo === 'letra' ? mesa.jogo.animar(ev, d.partida) : null; });
    }
    b = bilhete(certa ? (meu ? 'Correct!' : nome + ' got it right!') : (meu ? (ev.tempo ? 'Time is up!' : 'Not this time!') : nome + ' missed it.') + '<br><small>Answer: ' + escapar(ev.gabarito) + '</small>');
    (certa ? Som.certo : Som.errado)();
    return esperar(certa ? 900 : 2200).then(function () { b.remove(); return ev.tipo === 'letra' ? mesa.jogo.animar(ev, d.partida) : null; });
  }
  fecharPergunta();
  document.getElementById('faixa').firstChild.textContent = meu ? 'Here we go!' : d.colega.nome + ' is playing...';
  return mesa.jogo.animar(ev, d.partida);
}
// O banco devolve a situação nova junto com a resposta: a tela não espera a próxima consulta.
function responderBanco(funcao, args) {
  return chamar(funcao, args).then(function (r) { avisarColega(); if (r) receber(r); return r; });
}

// ---------- Folha da pergunta ----------
var TITULOS = { quiz: 'What is it?', complete: 'Complete the sentence!', tf: 'True or false?', spell: 'Spell the word!', order: 'Put the words in order!', letra: 'Letter challenge!' };
function urlImagem(i) { return i.o === 'storage' ? SUPABASE_URL + '/storage/v1/object/public/conteudo/' + i.c : i.c; }
function abrirPergunta(d) {
  var p = d.partida, q = p.pergunta;
  if (mesa.ordem === p.ordem) return;
  fecharPergunta();
  mesa.ordem = p.ordem;
  Som.vez();
  var f = document.createElement('section'), fim = performance.now() + p.prazo_ms, total = p.tempo_s * 1000;
  f.className = 'folha-pergunta fita-papel';
  f.setAttribute('aria-label', 'Question');
  f.innerHTML = '<span class="selo-nivel">LEVEL ' + q.nivel + '</span><h2 class="mao">' + TITULOS[q.formato] + '</h2>' +
    (q.letra ? '<b class="letra-grande mao">' + escapar(q.letra) + '</b>' : '') + (q.img ? '<img class="imagem" src="' + escapar(urlImagem(q.img)) + '" alt="">' : '') +
    (q.texto ? '<p class="frase">' + escapar(q.texto) + (q.formato === 'tf' ? '<button class="ouvir" type="button" aria-label="Listen"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="#5b3a1e"/><path d="M16 8a5 5 0 0 1 0 8" stroke="#5b3a1e" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>' : '') + '</p>' : '') +
    '<div class="' + (q.opcoes ? 'opcoes' : 'montar') + '"></div><div class="lapis-tempo" aria-hidden="true"><i></i></div>';
  quadro.querySelector('.meio').appendChild(f);
  mesa.folha = f; mesa.enviada = null;
  var caixa = f.querySelector('.opcoes, .montar'), barra = f.querySelector('.lapis-tempo i');
  mesa.relogio = setInterval(function () { barra.style.width = Math.max(0, Math.min(1, (fim - performance.now()) / total)) * 100 + '%'; }, 200);
  if (q.formato === 'tf') f.querySelector('.ouvir').onclick = function () { falar(q.texto); };
  function enviar(resposta) {
    if (mesa.enviada != null) return;
    mesa.enviada = resposta;
    f.querySelectorAll('.opcoes button, .montar button').forEach(function (b) { b.disabled = true; });
    responderBanco(JOGOS_DUELO[d.jogo].responder || 'duelo_responder_pergunta', { p_duelo: d.id, p_ordem: p.ordem, p_resposta: resposta }).then(function (r) {
      // Falha de rede: libera para tentar de novo.
      if (!r && mesa && mesa.folha === f) { mesa.enviada = null; f.querySelectorAll('button').forEach(function (b) { b.disabled = false; b.classList.remove('escolhida'); }); }
    });
  }
  if (q.opcoes) {
    q.opcoes.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opcao-papel'; b.textContent = o;
      b.onclick = function () { b.classList.add('escolhida'); enviar(o); };
      caixa.appendChild(b);
    });
    return;
  }
  // Montar a palavra (letras) ou a frase (palavras), como nos jogos dos níveis: envia quando completa.
  var postas = [], junta = q.formato === 'spell' ? '' : ' ';
  (function pintar() {
    caixa.innerHTML = '<div class="linha-pecas resposta">' + q.pecas.map(function (_, i) { return '<span class="peca-letra' + (postas[i] == null ? ' vaga' : '') + '">' + (postas[i] == null ? '' : escapar(q.pecas[postas[i]])) + '</span>'; }).join('') + '</div>' +
      '<div class="linha-pecas" style="margin: 1cqw 0">' + q.pecas.map(function (t, i) { return postas.indexOf(i) >= 0 ? '' : '<button class="peca-letra" type="button" data-i="' + i + '">' + escapar(t) + '</button>'; }).join('') + '</div>' +
      '<button class="desfazer" type="button"' + (postas.length ? '' : ' disabled') + '>UNDO</button>';
    caixa.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { postas.push(+b.dataset.i); pintar(); if (postas.length === q.pecas.length) enviar(postas.map(function (i) { return q.pecas[i]; }).join(junta)); }; });
    caixa.querySelector('.desfazer').onclick = function () { if (mesa.enviada == null) { postas.pop(); pintar(); } };
  })();
}
function retornoPergunta(certa, ev) {
  var f = mesa.folha, r = mesa.enviada;
  clearInterval(mesa.relogio);
  f.querySelectorAll('.opcao-papel').forEach(function (b) {
    b.disabled = true; b.classList.remove('escolhida');
    if (b.textContent === (certa ? r : ev.gabarito)) b.classList.add('certa'); else if (b.textContent === r) b.classList.add('errada');
  });
  var linha = f.querySelector('.resposta');
  if (linha) linha.classList.add(certa ? 'certa' : 'errada');
  if (certa) {
    Som.certo(); f.insertAdjacentHTML('beforeend', '<span class="selo-certo mao">Great job!</span>');
    var frase = f.querySelector('.frase');
    if (r !== 'TRUE' && r !== 'FALSE') falar(frase && frase.textContent.indexOf('____') >= 0 ? frase.textContent.replace('____', r) : r);
  } else {
    Som.errado();
    f.querySelector('.lapis-tempo').outerHTML = '<p class="retorno">' + (ev.tempo ? 'Time is up! ' : 'Almost! ') + 'The answer is: <b>' + escapar(ev.gabarito) + '</b></p>';
  }
  return esperar(certa ? 1100 : 2400).then(fecharPergunta);
}
function fecharPergunta() {
  if (!mesa || !mesa.folha) return;
  var f = mesa.folha;
  clearInterval(mesa.relogio);
  mesa.folha = null;
  f.classList.add('sai');
  setTimeout(function () { f.remove(); }, semMovimento ? 0 : 340);
}

// ---------- Resultado ----------
function telaResultado(d) {
  if (tela === 'resultado' + d.id) return;
  var eu = d.eu, ele = d.colega, venci = d.vencedor === 'eu', empate = d.vencedor === 'empate', jogo = JOGOS_DUELO[d.jogo];
  mesa = null;
  var a = jogo.linhas(d.partida.estado, eu), b = jogo.linhas(d.partida.estado, ele);
  function quem(p, ganhou) {
    return '<div class="jogador n' + p.numero + '"><canvas></canvas><span class="mao">' + escapar(p.nome) + '</span><span class="estado">' + (ganhou ? '★ WINNER ★' : p === eu ? 'YOU' : '&nbsp;') + '</span>' +
      (ganhou ? '<img class="premio-fim" src="imagens/multiplayer/trofeu.webp" alt="">' : empate ? '<img class="premio-fim" src="imagens/multiplayer/medalha.webp" alt="">' : '') + '</div>';
  }
  mostrar('resultado' + d.id, 'fim', '<h1 class="mao titulo-fim">' + (venci ? 'You won!' : empate ? 'It\'s a draw!' : 'Better luck next time!') + '</h1>' +
    (ele.abandonou ? '<p>' + escapar(ele.nome) + ' left the match.</p>' : '') +
    '<div class="versus">' + quem(eu, venci) + '<table class="placar">' + a.map(function (l, i) { return '<tr><td>' + l[1] + '</td><td>' + l[0] + '</td><td>' + b[i][1] + '</td></tr>'; }).join('') + '</table>' + quem(ele, d.vencedor === 'colega') + '</div>' +
    '<p>' + (venci ? 'What an adventure! ' : empate ? 'You are both great! ' : 'Good game! Keep practicing! ') + (d.soma ? 'Ranking: +' + eu.pontos + ' points!' : '') + '</p>' +
    '<div class="linha"><button class="botao-multi" type="button" data-ok>PLAY AGAIN</button></div>',
    function () {
      avatares(d);
      ligar('[data-ok]', function () { agir('duelo_sair', { p_duelo: d.id }); });
      if (d.vencedor === 'colega') { Som.fim(); return; }
      Som.vitoria();
      for (var i = 0, h = ''; i < 34; i++) h += '<i class="confete-papel' + (i % 3 ? '' : ' e') + '" style="left:' + Math.random() * 100 + '%;background:' + ['#f08ca6', '#ffd34a', '#8fcf8a', '#8dbcf5', '#e0a8ef'][i % 5] + ';--x:' + (Math.random() * 16 - 8) + 'cqw;--g:' + (Math.random() * 900 - 450) + 'deg;animation-delay:' + Math.random() * 1.6 + 's"></i>';
      quadro.insertAdjacentHTML('beforeend', h);
      setTimeout(function () { quadro.querySelectorAll('.confete-papel').forEach(function (c) { c.remove(); }); }, 5200);
    });
}

// ---------- Situação ----------
function desenhar() {
  if (!estado) return;
  var d = estado.duelo;
  ligarCanal(d ? d.id : null);
  Som.mudo = false;
  if (!d) { mesa = null; janela.hidden = true; if (escolhido) telaColegas(estado); else telaJogos(estado); }
  else if (d.status === 'convite') telaConvite(d);
  else if (d.status === 'sala') telaSala(d);
  else if (JOGOS_DUELO[d.jogo].partida) JOGOS_DUELO[d.jogo].partida(d); // jogo com tela própria (CARD CLASH)
  else telaPartida(d);
}
function receber(r) {
  if (saindo) return;
  var antes = estado && estado.duelo, d = r.duelo;
  // Resposta atrasada de uma consulta antiga não faz a partida voltar.
  if (antes && d && antes.id === d.id && antes.partida && (!d.partida || d.partida.versao < antes.partida.versao ||
      (d.partida.cartas && d.partida.cartas.passo < antes.partida.cartas.passo))) return;
  estado = r;
  // Convite ou sala que terminou sem partida: o colega saiu ou não respondeu.
  if (antes && !d && (antes.status === 'sala' || (antes.status === 'convite' && antes.convidei))) avisar(antes.colega.nome + ' is not in the room anymore.');
  else desenhar();
}
function atualizar() {
  if (buscando || saindo) return Promise.resolve();
  buscando = true;
  return chamar('duelo_estado').then(function (r) {
    buscando = false;
    if (r) receber(r); else if (!estado) mostrar('erro', '', '<p>Could not open 1VS1. Check the internet and try again.</p>');
  });
}
atualizar();
setInterval(atualizar, 2000);

// X e seta esquerda: voltam à MULTIPLAYER; com convite, sala ou partida aberta, pedem confirmação.
function sair() {
  saindo = true;
  var d = estado && estado.duelo;
  (d ? chamar('duelo_sair', { p_duelo: d.id }).then(avisarColega) : Promise.resolve()).then(function () {
    virar(function () { window.location.href = 'multiplayer.html'; }, true);
  });
}
function pedirSaida() {
  var d = estado && estado.duelo;
  if (!d || d.status === 'concluido') { sair(); return; }
  document.getElementById('janela-texto').textContent = d.status === 'jogando' ? 'If you leave now, your classmate wins the match.' : 'The room will be closed.';
  janela.hidden = false;
  document.getElementById('janela-ficar').focus();
}
document.getElementById('fechar').onclick = document.getElementById('voltar').onclick = pedirSaida;
document.getElementById('janela-sair').onclick = function () { janela.hidden = true; sair(); };
document.getElementById('janela-ficar').onclick = function () { janela.hidden = true; };
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') janela.hidden = true; });
