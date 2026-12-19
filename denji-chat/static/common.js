// Funcoes compartilhadas entre as telas

const TAIL_SVG =
  '<svg class="tail" viewBox="0 0 30 28" aria-hidden="true">' +
  '<path d="M3 0 L12 26 L25 0" fill="#fff" stroke="#0b0b0b" stroke-width="3" stroke-linejoin="round"/></svg>';

// Cria o HTML interno de um balao
function montarBalao(el) {
  el.innerHTML = '<div class="txt"></div>' + TAIL_SVG;
}

// Reduz a fonte ate o texto caber no balao
function ajustarTexto(balao) {
  const txt = balao.querySelector(".txt");
  txt.style.fontSize = "";
  let tamanho = parseFloat(getComputedStyle(txt).fontSize);
  while (txt.scrollHeight > txt.clientHeight + 1 && tamanho > 10) {
    tamanho -= 1;
    txt.style.fontSize = tamanho + "px";
  }
}

// Mostra um texto no balao (com animacao opcional)
function falar(balao, texto, animar) {
  const txt = balao.querySelector(".txt");
  txt.textContent = texto;
  balao.classList.remove("empty");
  ajustarTexto(balao);
  if (animar) {
    balao.classList.remove("pop");
    void balao.offsetWidth; // reinicia a animacao
    balao.classList.add("pop");
  }
}

function esvaziar(balao) {
  balao.classList.add("empty");
  balao.querySelector(".txt").textContent = "";
}

let _toastTimer;
function aviso(texto) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = texto;
  t.classList.add("on");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove("on"), 2200);
}

function chacoalhar(el) {
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

const NOMES = { zy: "Zy", lyni: "Lyni" };
