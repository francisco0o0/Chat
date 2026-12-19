(async function () {
  // Quem ja escolheu antes vai direto para a conversa (use /?trocar=1 para ver a abertura de novo)
  let salvo = null;
  try { salvo = localStorage.getItem("who"); } catch (e) {}
  if (salvo && NOMES[salvo] && !location.search.includes("trocar")) {
    location.replace("/chat");
    return;
  }

  const balao = document.getElementById("balao");
  const proximo = document.getElementById("proximo");
  const escolha = document.getElementById("escolha");
  montarBalao(balao);

  let falas = [];
  try {
    const r = await fetch("/static/falas.json", { cache: "no-store" });
    falas = (await r.json()).denji || [];
  } catch (e) {}

  let i = 0;

  function mostrarEscolha() {
    proximo.classList.add("hidden");
    escolha.classList.remove("hidden");
  }

  function mostrar(animar) {
    falar(balao, falas[i], animar);
  }

  if (!falas.length) {
    mostrarEscolha();
  } else {
    // as fontes do Google podem chegar depois: ajusta de novo quando carregarem
    mostrar(true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ajustarTexto(balao));
    if (falas.length === 1) mostrarEscolha();
  }

  proximo.addEventListener("click", () => {
    if (i < falas.length - 1) {
      i += 1;
      mostrar(true);
      if (i === falas.length - 1) mostrarEscolha();
    } else {
      mostrarEscolha();
    }
  });

  escolha.querySelectorAll("[data-who]").forEach((b) => {
    b.addEventListener("click", () => {
      try { localStorage.setItem("who", b.dataset.who); } catch (e) {}
      location.href = "/chat";
    });
  });
})();
