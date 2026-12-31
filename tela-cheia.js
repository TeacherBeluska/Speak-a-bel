// Botão de tela cheia sobre o marcador rosa da ilustração do livro, em todas as páginas do site dos alunos
// (pedido de Bel, 2026-12-28). As páginas abrem dentro da moldura site.html, que é quem fica em tela cheia:
// como a moldura nunca é trocada, a tela cheia continua nas trocas de página e só termina quando a criança
// aperta o marcador de novo (ou a tecla Esc). Página aberta fora da moldura é levada para dentro dela.
// Carregado no <head> de cada página. Aparelhos sem o recurso (iPhone) não mostram o botão.
// REMEMBER ME (2026-12-31): numa aba nova, recupera o login guardado no aparelho antes da checagem de login
// de cada página (este arquivo é o primeiro script do <head> de todas as páginas dos alunos).
try {
  var loginGuardado = localStorage.getItem('lembrar_sessao');
  if (loginGuardado && loginGuardado !== '1' && !sessionStorage.getItem('login')) sessionStorage.setItem('login', loginGuardado);
} catch (e) {}

(function () {
  var pagina = location.pathname.split('/').pop() + location.search;
  if (window.top === window.self) {
    location.replace('site.html?p=' + encodeURIComponent(pagina));
    return;
  }
  // A moldura guarda a página atual (para recarregar sem perder o lugar) e devolve o estado da tela cheia.
  parent.postMessage({ tipo: 'pagina', pagina: pagina, titulo: document.title }, '*');

  var estado = { ativo: false, permitido: false };
  var botao = null;
  var EXPANDIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var REDUZIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function desenhar() {
    if (!botao) return;
    botao.hidden = !estado.permitido;
    botao.innerHTML = estado.ativo ? REDUZIR : EXPANDIR;
    botao.setAttribute('aria-label', estado.ativo ? 'Exit full screen' : 'Full screen');
    botao.title = estado.ativo ? 'Exit full screen' : 'Full screen';
  }
  window.addEventListener('message', function (e) {
    if (e.source !== parent) return;
    var d = e.data || {};
    if (d.tipo === 'tela-cheia-estado') { estado = d; desenhar(); }
  });
  document.addEventListener('DOMContentLoaded', function () {
    var livro = document.querySelector('.mesa > .livro');
    if (!livro) return;
    botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'tela-cheia';
    botao.hidden = true;
    botao.addEventListener('click', function (e) {
      e.stopPropagation();
      parent.postMessage({ tipo: 'tela-cheia' }, '*');
    });
    livro.appendChild(botao);
    desenhar();
  });
})();
