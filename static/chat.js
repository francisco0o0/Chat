(async function () {
  let who = null;
  try { who = localStorage.getItem("who"); } catch (e) {}
  if (!who || !NOMES[who]) {
    location.replace("/?trocar=1");
    return;
  }

  const balao = { zy: document.getElementById("b-zy"), lyni: document.getElementById("b-lyni") };
  montarBalao(balao.zy);
  montarBalao(balao.lyni);

  const $ = (id) => document.getElementById(id);
  const proximo = $("proximo");
  const vazio = $("vazio");
  const quem = $("quem");
  quem.textContent = NOMES[who];
  quem.classList.add(who);

  let ocupado = false;

  // ---------- estado ----------
  function marcarNovo(pending) {
    proximo.classList.toggle("novo", pending > 0);
  }

  function atualizarVazio() {
    const algum = !balao.zy.classList.contains("empty") || !balao.lyni.classList.contains("empty");
    vazio.classList.toggle("hidden", algum || proximo.classList.contains("novo"));
  }

  async function carregar() {
    const r = await fetch("/api/state?who=" + who, { cache: "no-store" });
    const s = await r.json();
    for (const p of ["zy", "lyni"]) {
      if (s.bubbles[p]) falar(balao[p], s.bubbles[p].text, false);
      else esvaziar(balao[p]);
    }
    marcarNovo(s.pending);
    atualizarVazio();
    return s;
  }

  try { await carregar(); } catch (e) { aviso("Sem conexão com o servidor"); }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { ajustarTexto(balao.zy); ajustarTexto(balao.lyni); });
  }

  // avisa (bolinha pulsando) quando chegar fala nova
  setInterval(async () => {
    if (ocupado || document.hidden) return;
    try {
      const r = await fetch("/api/state?who=" + who, { cache: "no-store" });
      const s = await r.json();
      marcarNovo(s.pending);
      atualizarVazio();
    } catch (e) {}
  }, 8000);

  // ---------- botao Proximo ----------
  proximo.addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      const r = await fetch("/api/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who }),
      });
      const d = await r.json();
      if (d.message) {
        falar(balao[d.message.author], d.message.text, true);
        marcarNovo(d.pending);
      } else {
        chacoalhar(proximo);
        aviso("Sem falas novas por enquanto");
        marcarNovo(0);
      }
      atualizarVazio();
    } catch (e) {
      aviso("Sem conexão com o servidor");
    }
    ocupado = false;
  });

  // ---------- menu ----------
  const overlay = $("overlay");
  const cardMenu = $("cardMenu");
  const cardEscrever = $("cardEscrever");
  const lista = $("lista");
  const MAX_BALOES = 12;
  const MAX_CHARS = 160;

  // ---------- editor do grupo de baloes ----------
  function renumerar() {
    const itens = lista.querySelectorAll(".item");
    itens.forEach((it, n) => {
      it.querySelector(".rotulo").textContent = "Balão " + (n + 1);
      it.querySelector(".rm").classList.toggle("hidden", itens.length === 1);
    });
    $("btnMais").classList.toggle("hidden", itens.length >= MAX_BALOES);
  }

  function novoBalao(focar) {
    const it = document.createElement("div");
    it.className = "item";
    it.innerHTML =
      '<div class="topo"><span class="rotulo"></span>' +
      '<span class="cont"><span class="n">0</span>/' + MAX_CHARS + "</span>" +
      '<button type="button" class="rm" aria-label="Remover balão">✕</button></div>' +
      '<textarea maxlength="' + MAX_CHARS + '" placeholder="SUA FALA…"></textarea>';
    const ta = it.querySelector("textarea");
    ta.addEventListener("input", () => { it.querySelector(".n").textContent = ta.value.length; });
    it.querySelector(".rm").addEventListener("click", () => { it.remove(); renumerar(); });
    lista.appendChild(it);
    renumerar();
    if (focar) { ta.focus(); it.scrollIntoView({ block: "nearest" }); }
  }

  function limparEditor() {
    lista.innerHTML = "";
    novoBalao(false);
  }

  novoBalao(false);
  $("btnMais").addEventListener("click", () => novoBalao(true));

  function abrirMenu() {
    cardEscrever.classList.add("hidden");
    cardMenu.classList.remove("hidden");
    overlay.classList.remove("hidden");
  }
  function fecharMenu() { overlay.classList.add("hidden"); }

  $("menuBtn").addEventListener("click", abrirMenu);
  $("btnFechar").addEventListener("click", fecharMenu);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) fecharMenu(); });

  $("btnEscrever").addEventListener("click", () => {
    cardMenu.classList.add("hidden");
    cardEscrever.classList.remove("hidden");
    const primeiro = lista.querySelector("textarea");
    if (primeiro) primeiro.focus();
  });
  $("btnVoltar").addEventListener("click", abrirMenu);

  $("btnTrocar").addEventListener("click", () => {
    try { localStorage.removeItem("who"); } catch (e) {}
    location.href = "/?trocar=1";
  });

  $("btnEnviar").addEventListener("click", async () => {
    const textos = [...lista.querySelectorAll("textarea")].map((t) => t.value.trim()).filter(Boolean);
    const botao = $("btnEnviar");
    if (!textos.length) { chacoalhar(botao); aviso("Escreva pelo menos um balão"); return; }
    botao.disabled = true;
    try {
      const r = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who, texts: textos }),
      });
      if (!r.ok) throw new Error();
      limparEditor();
      fecharMenu();
      aviso(textos.length > 1 ? "Enviados " + textos.length + " balões!" : "Enviado!");
      const s = await (await fetch("/api/state?who=" + who, { cache: "no-store" })).json();
      marcarNovo(s.pending);
      atualizarVazio();
    } catch (e) {
      aviso("Não consegui enviar. Tente de novo");
    }
    botao.disabled = false;
  });
})();
