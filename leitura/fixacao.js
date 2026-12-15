// Fixação das leituras: perguntas de memória, explicação curta (técnica de Feynman) e revisão espaçada.
// Tudo fica só neste aparelho (localStorage). Nada é enviado: o botão do fechamento só copia o texto.
(function () {
  "use strict";
  var KF = "estudo:fix", KE = "estudo:explique";
  var ROT = {sim: "Lembrei", parcial: "Em parte", nao: "Não lembrei"};
  var semana = Number(document.body.getAttribute("data-semana") || 0);

  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function hoje() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function br(s) { return s ? s.split("-").reverse().join("/") : ""; }
  function dias(s) { return s ? Math.round((new Date(hoje()) - new Date(s)) / 864e5) : 0; }
  function palavras(t) { return (t.trim().match(/\S+/g) || []).length; }
  function texto(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }
  function avisar() { document.dispatchEvent(new Event("fx:muda")); }

  var css = [
    ".fixacao,.explique,#revisao,#fechamento{background:var(--cartao);border:1px solid var(--linha);border-radius:14px;padding:12px 16px;margin:16px 0}",
    ".fixacao h3,.explique h3,#revisao h3{margin:4px 0 6px}",
    ".fq{border-top:1px solid var(--linha);padding:10px 0}.fq:first-of-type{border-top:0}",
    ".fq .perg{margin:0 0 4px}.fq details{margin:6px 0 0;padding:8px 12px;background:var(--fundo)}",
    ".fx-marca{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}",
    ".fx-marca button{flex:1;min-width:88px;font:inherit;font-size:15px;padding:9px 6px;border-radius:10px;border:1px solid var(--linha);background:var(--cartao);color:var(--texto)}",
    ".fx-marca button.on{font-weight:600;border-width:2px}",
    ".fx-marca button.on[data-r=sim]{border-color:#2f8a4a;color:#2f8a4a}.fx-marca button.on[data-r=parcial]{border-color:#b8860b;color:#b8860b}.fx-marca button.on[data-r=nao]{border-color:var(--alerta);color:var(--alerta)}",
    ".fx-placar{color:var(--suave);font-size:15px;margin:6px 0 0}",
    ".explique textarea{width:100%;min-height:170px;font:inherit;font-size:16px;line-height:1.5;padding:10px 12px;border-radius:10px;border:1px solid var(--linha);background:var(--fundo);color:var(--texto)}",
    ".pontos{list-style:none;padding-left:0}.pontos label{display:flex;gap:10px;align-items:flex-start}.pontos input{margin-top:4px;width:20px;height:20px;flex:none}",
    ".fx-btn{display:block;width:100%;margin:12px 0 4px;padding:13px;border-radius:12px;border:0;background:var(--pri);color:#fff;font:inherit;font-weight:600}",
    "#fx-resumo li{margin:4px 0}.fx-copia{width:100%;min-height:200px;font-size:14px;margin-top:8px}"
  ].join("");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // ---------- perguntas ----------
  function pintar(div, r) { div.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-r") === r); }); }
  function botoes(id, meta) {
    var div = document.createElement("div"); div.className = "fx-marca";
    ["sim", "parcial", "nao"].forEach(function (r) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("data-r", r); b.textContent = ROT[r];
      b.addEventListener("click", function () {
        var f = ler(KF), ant = f[id] || {};
        f[id] = Object.assign({}, ant, meta, {r: r, d: hoje(), h: (ant.h || []).concat(r).slice(-8)});
        gravar(KF, f); pintar(div, r); avisar();
      });
      div.appendChild(b);
    });
    var atual = (ler(KF)[id] || {}).r; if (atual) pintar(div, atual);
    return div;
  }
  function placar(sec) {
    var p = sec.querySelector(".fx-placar"); if (!p) { p = document.createElement("p"); p.className = "fx-placar"; sec.appendChild(p); }
    var f = ler(KF), qs = sec.querySelectorAll(".fq"), c = {sim: 0, parcial: 0, nao: 0}, n = 0;
    qs.forEach(function (q) { var r = (f[q.getAttribute("data-id")] || {}).r; if (r) { c[r]++; n++; } });
    p.textContent = n ? (n + " de " + qs.length + " marcadas: " + c.sim + " lembrei, " + c.parcial + " em parte, " + c.nao + " não lembrei") : "Responda de cabeça antes de abrir cada resposta.";
  }
  document.querySelectorAll(".fixacao").forEach(function (sec) {
    var tema = sec.getAttribute("data-titulo") || "";
    sec.querySelectorAll(".fq").forEach(function (q, i) {
      var det = q.querySelector("details"); if (!det) return;
      var meta = {s: semana, t: tema, i: i + 1, p: texto(q.querySelector(".perg")).replace(/^\d+\.\s*/, ""), a: texto(det.querySelector(".resp") || det).replace(/^Ver resposta\s*/, "")};
      det.appendChild(botoes(q.getAttribute("data-id"), meta));
    });
    placar(sec);
    document.addEventListener("fx:muda", function () { placar(sec); });
  });

  // ---------- revisão espaçada: o que ficou para trás nas semanas anteriores ----------
  // "Em parte" e "não lembrei" voltam na leitura seguinte. "Lembrei" volta depois de 14 dias, e de novo depois de 42; após três acertos seguidos, sai da fila.
  function seguidos(h) { var n = 0; for (var k = (h || []).length - 1; k >= 0 && h[k] === "sim"; k--) n++; return n; }
  function vence(x) {
    if (!x.r || !x.s || x.s >= semana) return false;
    if (x.r !== "sim") return true;
    var n = seguidos(x.h); return n < 3 && dias(x.d) >= (n === 1 ? 14 : 42);
  }
  var rev = document.getElementById("revisao");
  if (rev) {
    var f = ler(KF), fila = Object.keys(f).filter(function (k) { return vence(f[k]); })
      .sort(function (a, b) { var x = f[a], y = f[b]; return (x.r === "sim") - (y.r === "sim") || (x.d < y.d ? -1 : x.d > y.d ? 1 : 0); }).slice(0, 5);
    if (!fila.length) { rev.style.display = "none"; }
    else {
      var h = document.createElement("h3"); h.textContent = "Antes de começar: revisão (" + fila.length + ")"; rev.appendChild(h);
      var pp = document.createElement("p"); pp.className = "suave"; pp.textContent = "Perguntas de leituras anteriores que você marcou como em parte ou não lembrei, ou que acertou há tempo. Responda de cabeça e marque de novo."; rev.appendChild(pp);
      fila.forEach(function (id) {
        var x = f[id], q = document.createElement("div"); q.className = "fq";
        var perg = document.createElement("p"); perg.className = "perg"; perg.textContent = x.p; q.appendChild(perg);
        var orig = document.createElement("p"); orig.className = "suave"; orig.textContent = "Semana " + x.s + " · " + x.t + " · última marca: " + (ROT[x.r] || "") + ", em " + br(x.d); q.appendChild(orig);
        var det = document.createElement("details"), sm = document.createElement("summary"); sm.textContent = "Ver resposta"; det.appendChild(sm);
        var a = document.createElement("p"); a.textContent = x.a; det.appendChild(a); det.appendChild(botoes(id, {})); q.appendChild(det);
        rev.appendChild(q);
      });
    }
  }

  // ---------- explicação ----------
  document.querySelectorAll(".explique").forEach(function (sec) {
    var id = sec.getAttribute("data-id"), titulo = sec.getAttribute("data-titulo") || "", ta = sec.querySelector("textarea");
    var reg = ler(KE)[id] || {};
    var info = document.createElement("p"); info.className = "suave";
    function mostrar() { var r = ler(KE)[id]; info.textContent = r && r.texto ? "Guardado neste aparelho em " + br(r.d) + " · " + palavras(r.texto) + " palavras" : "Fica guardado só neste aparelho. Dá para ditar pelo microfone do teclado."; }
    function salvar(mud) { var e = ler(KE); e[id] = Object.assign({s: semana, t: titulo}, e[id] || {}, mud); gravar(KE, e); avisar(); }
    if (ta) {
      if (reg.texto) ta.value = reg.texto;
      ta.after(info); mostrar();
      ta.addEventListener("input", function () { salvar({texto: ta.value, d: hoje()}); mostrar(); });
    }
    var lis = sec.querySelectorAll(".pontos li");
    lis.forEach(function (li, i) {
      var lab = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox";
      cb.checked = (reg.ok || []).indexOf(i) >= 0;
      while (li.firstChild) lab.appendChild(li.firstChild);
      lab.insertBefore(cb, lab.firstChild); li.appendChild(lab);
      cb.addEventListener("change", function () {
        var ok = ((ler(KE)[id] || {}).ok || []).filter(function (j) { return j !== i; });
        if (cb.checked) ok.push(i);
        salvar({ok: ok.sort(), np: lis.length});
      });
    });
  });

  // ---------- fechamento: resumo e texto para mandar ao agente ----------
  var fech = document.getElementById("fechamento");
  if (!fech) return;
  var lista = document.getElementById("fx-resumo");
  function conta(sec) {
    var f = ler(KF), c = {sim: 0, parcial: 0, nao: 0, falta: 0}, quais = {parcial: [], nao: [], falta: []};
    sec.querySelectorAll(".fq").forEach(function (q, i) { var r = (f[q.getAttribute("data-id")] || {}).r; if (r) c[r]++; else c.falta++; if (r !== "sim") quais[r || "falta"].push(i + 1); });
    return {c: c, quais: quais, n: sec.querySelectorAll(".fq").length};
  }
  function montar() {
    var linhas = [], itens = [];
    document.querySelectorAll(".fixacao").forEach(function (sec) {
      var k = conta(sec), t = sec.getAttribute("data-titulo");
      var s = t + ": " + k.c.sim + " de " + k.n + " lembradas";
      if (k.quais.parcial.length) s += "; em parte: " + k.quais.parcial.join(", ");
      if (k.quais.nao.length) s += "; não lembrei: " + k.quais.nao.join(", ");
      if (k.quais.falta.length) s += "; sem marca: " + k.quais.falta.join(", ");
      linhas.push(s); itens.push(s);
    });
    var e = ler(KE), expl = [];
    document.querySelectorAll(".explique").forEach(function (sec) {
      var id = sec.getAttribute("data-id"), r = e[id] || {}, t = sec.getAttribute("data-titulo");
      var pontos = Array.prototype.map.call(sec.querySelectorAll(".pontos li"), function (li) { return texto(li); });
      var ok = r.ok || [], faltou = pontos.filter(function (_, i) { return ok.indexOf(i) < 0; });
      itens.push("Explicação · " + t + ": " + (r.texto && r.texto.trim() ? palavras(r.texto) + " palavras, " + ok.length + " de " + pontos.length + " pontos-chave conferidos" : "ainda não escrita"));
      if (r.texto && r.texto.trim()) {
        expl.push("## " + t + " (pontos-chave conferidos: " + ok.length + " de " + pontos.length + ")\n" + r.texto.trim() + (faltou.length ? "\n[Pontos que não marquei: " + faltou.join(" | ") + "]" : ""));
      }
    });
    lista.innerHTML = "";
    itens.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; lista.appendChild(li); });
    var cab = "Leitura da semana " + semana + " · fixação e explicações · copiado em " + br(hoje());
    return cab + "\n\nPerguntas\n" + linhas.map(function (s) { return "- " + s; }).join("\n") + (expl.length ? "\n\nExplicações\n\n" + expl.join("\n\n") : "\n\n(Nenhuma explicação escrita ainda.)");
  }
  montar();
  document.addEventListener("fx:muda", montar);
  var msg = document.getElementById("fx-msg");
  document.getElementById("fx-copiar").addEventListener("click", function () {
    var t = montar();
    function manual() {
      var old = fech.querySelector(".fx-copia"); if (old) old.remove();
      var ta = document.createElement("textarea"); ta.className = "fx-copia"; ta.readOnly = true; ta.value = t; fech.appendChild(ta);
      ta.focus(); ta.select(); msg.textContent = "Não consegui copiar sozinho. Selecione o texto abaixo e copie.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = "Copiado. Cole na conversa com o agente."; }, manual);
    else manual();
  });
})();
