// Mensagens da professora (pop-up) e tempo de uso, em todas as páginas dos alunos depois do login.
// A cada página aberta, a cada minuto com o site visível e ao sair, avisa o banco (registrar_uso), que mede o tempo e devolve
// as mensagens pendentes. O pop-up espera um momento seguro: nunca abre durante um jogo, no resultado nem numa partida 1VS1.
// O painel usa só o desenho da folha (Recado.html), na prévia.
var Recado = {
  html: function () {
    return '<div class="recado" role="dialog" aria-modal="true" aria-labelledby="recado-titulo">' +
      '<svg viewBox="0 0 120 90" aria-hidden="true" stroke="#7a5534" stroke-width="4" stroke-linejoin="round"><rect x="8" y="14" width="104" height="70" rx="8" fill="#ffe08a"/>' +
      '<path d="M10 18l50 40 50-40" fill="#fff3c4"/><path d="M60 64c-22-14-18-30-8-30 5 0 8 5 8 8 0-3 3-8 8-8 10 0 14 16-8 30z" fill="#e85a8a" stroke-width="3"/></svg>' +
      '<h2 id="recado-titulo">A message from your teacher!</h2><p></p><button type="button">Close and keep playing</button></div>';
  }
};

(function () {
  if (typeof sbAluno === 'undefined') return;
  var fila = [], fechadas = {}, fundo = null, calma = 0;

  function sinal() {
    sbAluno.rpc('registrar_uso').then(function (r) {
      if (r.error) throw r.error;
      fila = (r.data || []).filter(function (m) { return !fechadas[m.id]; });
    }).catch(function (e) { console.warn('Uso e mensagens:', e); });
  }

  function momentoSeguro() {
    if (document.hidden || document.querySelector('.virando, .fundo-janela:not([hidden])')) return false; // folha virando ou outra janela aberta
    if (document.querySelector('.nav-off')) return false;              // niveis.html: jogo ou resultado na tela
    if (typeof estado !== 'undefined' && /duelo/.test(location.pathname) && (!estado || estado.duelo)) return false; // convite, sala ou partida 1VS1
    return true;
  }

  // Chamada a cada segundo: abre depois de 2 s seguidos de momento seguro, para o presente da tela do nível vir antes.
  function mostrar() {
    if (fundo || !fila.length || !momentoSeguro()) { calma = 0; return; }
    if (++calma < 2) return;
    var m = fila.shift(), mesa = document.querySelector('.mesa');
    fundo = document.createElement('div');
    fundo.className = 'recado-fundo';
    fundo.innerHTML = Recado.html();
    fundo.querySelector('p').textContent = m.texto;
    document.body.appendChild(fundo);
    if (mesa) mesa.inert = true;
    var botao = fundo.querySelector('button');
    botao.onclick = function () {
      fechadas[m.id] = true;
      sbAluno.rpc('ler_mensagem', { p_id: m.id }).then(function (r) { if (r.error) console.warn('Mensagem:', r.error.message); });
      fundo.remove();
      fundo = null;
      if (mesa) mesa.inert = !!document.querySelector('.janela-presente'); // presente aberto por baixo continua valendo
    };
    botao.focus();
  }

  sinal();
  setInterval(function () { if (!document.hidden) sinal(); }, 60000);
  document.addEventListener('visibilitychange', sinal);
  setInterval(mostrar, 1000);
})();
