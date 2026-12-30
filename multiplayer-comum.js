// Partes comuns das páginas da MULTIPLAYER (multiplayer.html, missoes.html e duelo.html).
var livro = document.querySelector('.livro');
var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mesma transição das outras páginas: a folha vira (0,75 s) e só depois a ação acontece. esq = folha da esquerda (voltar).
function virar(acao, esq) {
  if (semMovimento) { acao(); return; }
  if (livro.classList.contains('virando')) return;
  livro.classList.toggle('esq', !!esq);
  livro.classList.add('virando');
  setTimeout(acao, 750);
}
function desvirar() { livro.classList.remove('virando', 'esq'); }
livro.querySelectorAll('a[href]').forEach(function (link) {
  link.addEventListener('click', function (e) {
    e.preventDefault();
    virar(function () { window.location.href = link.href; }, link.dataset.virar === 'esq');
  });
});
// Voltar pelo navegador pode reabrir a página guardada com a folha virada.
window.addEventListener('pageshow', desvirar);

// Avatar salvo do aluno (cabeça e tronco), com o mesmo desenho do restante do site.
var RECORTE_AVATAR = [126, 36, 240, 280];
function desenharAvatar(canvas, avatar) {
  var chave = JSON.stringify(avatar || null);
  if (canvas.dataset.avatar === chave) return; // só redesenha quando muda
  canvas.dataset.avatar = chave;
  canvas.width = 360; canvas.height = 420;
  AvatarDesenho.retrato(canvas, avatar || AVATAR_PADRAO, RECORTE_AVATAR);
}

// Diminui a letra só o necessário para o texto caber na largura.
function caber(el) {
  el.dataset.caber = '';
  el.style.fontSize = '';
  if (el.clientWidth && el.scrollWidth > el.clientWidth) {
    el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * Math.max(.5, el.clientWidth / el.scrollWidth * .98) + 'px';
  }
}
// A fonte pode chegar depois do texto: mede de novo quando ela carregar.
if (document.fonts) document.fonts.addEventListener('loadingdone', function () { document.querySelectorAll('[data-caber]').forEach(caber); });
function escapar(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; }
