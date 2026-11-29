import {
  items,
  missions,
  count,
  controls,
  readSave,
  saveOptions,
} from "./state.js";
const $ = (s) => document.querySelector(s);
function slotMarkup(it, i, selected) {
  return (
    '<div class="slot ' +
    (it ? "" : "empty ") +
    (selected ? " selected" : "") +
    '"><span class="num">' +
    (i < 9 ? i + 1 : "") +
    "</span>" +
    (it
      ? (items[it.id].image
          ? '<img src="./assets/ui/' + items[it.id].image + '.png" alt="">'
          : '<span class="sym">' + items[it.id].mark + "</span>") +
        '<span class="qty">' +
        (it.n > 1 ? it.n : "") +
        "</span>"
      : "") +
    "</div>"
  );
}
export class UI {
  constructor(app) {
    this.app = app;
    this.mode = "home";
    this.invPick = -1;
    this.nodes = {};
    for (const id of [
      "cover",
      "homeNav",
      "loading",
      "hud",
      "overlay",
      "panel",
      "life",
      "stamina",
      "hp",
      "district",
      "missionName",
      "missionText",
      "waypoint",
      "interact",
      "toast",
      "hotbar",
      "equipped",
      "fps",
      "cross",
      "wound",
    ])
      this.nodes[id] = document.getElementById(id);
    this.nodes.homeNav.hidden = true;
    this.nodes.homeNav.onclick = (e) => {
      let k = e.target.closest("button")?.dataset.do;
      if (k === "new") {
        if (readSave()) this.askNew();
        else app.start(false);
      }
      if (k === "continue") app.start(true);
      if (["settings", "credits", "controls"].includes(k)) this[k]();
    };
    this.msgTime = 0;
  }
  loaded() {
    this.nodes.loading.hidden = true;
    this.nodes.homeNav.hidden = false;
    $('#homeNav [data-do="continue"]').disabled = !readSave();
  }
  askNew() {
    this.dialog(
      "new",
      "Partida local",
      "Começar de novo?",
      '<p class="bodytext">A nova noite substituirá o progresso salvo neste navegador.</p>',
      [
        ["Começar nova partida", () => this.app.start(false)],
        ["Voltar", () => this.close()],
      ],
    );
  }
  dialog(mode, kicker, title, body = "", actions = []) {
    this.mode = mode;
    this.app.release();
    let p = this.nodes.panel;
    p.innerHTML =
      '<div class="panel-head"><span class="overline">' +
      kicker +
      '</span><button class="close" aria-label="Fechar">×</button></div><h2 id="panelTitle">' +
      title +
      "</h2>" +
      body +
      '<div class="actions"></div>';
    this.nodes.overlay.hidden = false;
    p.querySelector(".close").onclick = () => this.back();
    const a = p.querySelector(".actions");
    for (const [label, fn, cls, disabled] of actions) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = fn;
      if (cls) b.className = cls;
      b.disabled = !!disabled;
      a.append(b);
    }
    (
      a.querySelector("button:not(:disabled)") || p.querySelector("button")
    ).focus();
  }
  back() {
    if (this.mode === "death") {
      this.app.home();
      return;
    }
    if (
      ["settings", "controls", "credits"].includes(this.mode) &&
      this.app.started
    ) {
      this.pause();
      return;
    }
    this.close();
  }
  close() {
    this.nodes.overlay.hidden = true;
    this.mode = this.app.started ? "play" : "home";
    if (this.app.started) this.app.capture();
  }
  begin() {
    this.nodes.cover.hidden = true;
    this.nodes.hud.hidden = false;
    this.close();
    this.refresh();
  }
  pause() {
    this.app.persist();
    this.dialog("pause", "Canal em espera", "Pausa", "", [
      ["Retomar", () => this.close(), "primary"],
      ["Configurações", () => this.settings()],
      ["Controles", () => this.controls()],
      ["Salvar e sair ao menu", () => this.app.home()],
    ]);
  }
  controls() {
    this.dialog(
      "controls",
      "Manual de campo",
      "Controles",
      '<div class="rows">' +
        controls
          .map(([a, b]) => "<kbd>" + a + "</kbd><span>" + b + "</span>")
          .join("") +
        "</div>",
      [["Voltar", () => this.back()]],
    );
  }
  credits() {
    this.dialog(
      "credits",
      "Ficha técnica",
      "Créditos",
      '<p class="bodytext">Santa Íria e a missão Última Frequência foram criadas para Nocturne II.</p><p class="bodytext"><b>Quaternius</b> · Personagens e animações.<br><b>Kenney</b> · Hexagon Kit, Nature Kit, Blaster Kit e Space UI Expansion.<br><b>Three.js</b> · Renderização 3D.</p>',
      [["Voltar", () => this.back()]],
    );
  }
  settings() {
    const o = this.app.opt;
    const rows = [
      ["range", "Distância de visão", 48, 110, 1],
      ["resolution", "Escala de resolução", 0.55, 1, 0.05],
      ["sensitivity", "Sensibilidade do mouse", 0.4, 2, 0.1],
      ["master", "Volume geral", 0, 1, 0.05],
      ["ambient", "Ambiente", 0, 1, 0.05],
      ["sfx", "Efeitos sonoros", 0, 1, 0.05],
    ];
    let content =
      '<div class="form"><label>Perfil gráfico <select id="quality">' +
      ["Baixo", "Médio", "Alto", "Personalizado"]
        .map(
          (k) =>
            "<option " +
            (k === o.quality ? "selected" : "") +
            ">" +
            k +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      rows
        .map(
          ([k, l, min, max, st]) =>
            "<label>" +
            l +
            '<input aria-label="' +
            l +
            '" data-opt="' +
            k +
            '" type="range" min="' +
            min +
            '" max="' +
            max +
            '" step="' +
            st +
            '" value="' +
            o[k] +
            '"></label>',
        )
        .join("") +
      [
        ["shadows", "Sombra de contato"],
        ["effects", "Efeitos de céu e disparo"],
        ["fps", "Mostrar FPS"],
      ]
        .map(
          ([k, l]) =>
            "<label>" +
            l +
            '<input data-opt="' +
            k +
            '" type="checkbox" ' +
            (o[k] ? "checked" : "") +
            "></label>",
        )
        .join("") +
      "</div>";
    this.dialog("settings", "Rádio e imagem", "Configurações", content, [
      ["Concluir", () => this.back(), "primary"],
    ]);
    $("#quality").onchange = (e) => {
      const k = e.target.value;
      if (k !== "Personalizado") {
        const [range, resolution, shadows, effects] = {
          Baixo: [50, 0.65, false, false],
          Médio: [77, 1, true, true],
          Alto: [105, 1, true, true],
        }[k];
        Object.assign(o, { range, resolution, shadows, effects });
      }
      o.quality = k;
      this.applyOptions();
      this.settings();
    };
    this.nodes.panel.querySelectorAll("[data-opt]").forEach(
      (input) =>
        (input.oninput = () => {
          const k = input.dataset.opt;
          o[k] = input.type === "checkbox" ? input.checked : +input.value;
          if (["range", "resolution", "shadows", "effects"].includes(k)) {
            o.quality = "Personalizado";
            $("#quality").value = o.quality;
          }
          this.applyOptions();
        }),
    );
  }
  applyOptions() {
    saveOptions(this.app.opt);
    this.app.sound.levels();
    this.app.view.resize();
  }
  notify(t) {
    this.nodes.toast.textContent = t;
    this.nodes.toast.classList.add("on");
    this.msgTime = 2.7;
  }
  refresh() {
    const s = this.app.s;
    if (!s) return;
    const m = missions[s.quest],
      n = this.nodes;
    n.missionName.textContent = m[0];
    n.missionText.textContent = m[1];
    n.hotbar.innerHTML = s.slots
      .slice(0, 9)
      .map((it, i) => slotMarkup(it, i, i === s.selected))
      .join("");
    const it = s.slots[s.selected],
      def = items[it?.id];
    n.equipped.textContent = it
      ? def.name +
        (def.mag ? "  ·  " + s.mag[it.id] + " / " + count(s, "ammo") : "")
      : "Mãos livres";
    this.app.player.equip(it?.id);
  }
  inventory() {
    const s = this.app.s;
    let text =
      this.invPick >= 0
        ? s.slots[this.invPick]
          ? items[s.slots[this.invPick].id].name
          : "Espaço livre"
        : "Escolha um item";
    let it = s.slots[this.invPick];
    this.dialog(
      "inventory",
      "Equipamento de campo",
      "Mochila",
      '<p class="hint">A primeira fileira é a hotbar. Selecione um espaço e depois o destino para trocar os itens.</p><div class="invgrid"></div><p class="hint">' +
        text +
        "</p>" +
        (s.side === 1
          ? '<p class="bodytext">Ronda de Íris · ' +
            (count(s, "serum")
              ? "Devolva o antibiótico à guarda."
              : "Procure a bolsa de campo na clareira a sudeste do parque.") +
            "</p>"
          : ""),
      [
        [
          "Equipar na hotbar",
          () => {
            if (this.invPick >= 9) {
              let k = s.slots.slice(0, 9).indexOf(null);
              if (k < 0) k = s.selected;
              [s.slots[k], s.slots[this.invPick]] = [
                s.slots[this.invPick],
                s.slots[k],
              ];
              s.selected = k;
            } else s.selected = this.invPick;
            this.invPick = -1;
            this.refresh();
            this.app.persist();
            this.close();
          },
          "",
          !it,
        ],
        [
          "Descartar uma unidade",
          () => {
            if (--it.n === 0) s.slots[this.invPick] = null;
            this.invPick = -1;
            this.refresh();
            this.app.persist();
            this.inventory();
          },
          "minor",
          !it || ["fuse", "serum"].includes(it.id),
        ],
        ["Fechar mochila", () => this.close()],
      ],
    );
    const grid = this.nodes.panel.querySelector(".invgrid");
    s.slots.forEach((it, i) => {
      const temp = document.createElement("div");
      temp.innerHTML = slotMarkup(it, i, i === s.selected);
      const b = document.createElement("button");
      b.className =
        temp.firstChild.className + (i === this.invPick ? " chosen" : "");
      b.innerHTML = temp.firstChild.innerHTML;
      b.title = it ? items[it.id].name : "Espaço livre";
      b.setAttribute("aria-label", i + 1 + " · " + b.title);
      b.onclick = () => {
        if (this.invPick >= 0 && this.invPick !== i) {
          [s.slots[i], s.slots[this.invPick]] = [
            s.slots[this.invPick],
            s.slots[i],
          ];
          this.invPick = -1;
          this.refresh();
          this.app.persist();
        } else this.invPick = this.invPick === i ? -1 : i;
        this.inventory();
      };
      grid.append(b);
    });
  }
  paint(dt, fps) {
    const g = this.app,
      s = g.s,
      n = this.nodes,
      p = g.player.root.position;
    n.hp.textContent = Math.ceil(s.hp);
    n.life.style.width = s.hp + "%";
    n.stamina.style.width = s.stamina + "%";
    n.district.textContent = g.world.district(p.x, p.z);
    n.cross.hidden = !g.aiming;
    n.fps.textContent = g.opt.fps ? fps + " FPS" : "";
    n.wound.style.opacity = Math.min(0.52, g.player.flash * 4);
    let c = g.near;
    n.interact.hidden = !c;
    if (c) n.interact.innerHTML = "<kbd>E</kbd> " + c.label;
    const mission = missions[s.quest],
      wp = n.waypoint;
    if (s.quest === 4) {
      wp.hidden = true;
    } else {
      let dist = Math.hypot(mission[2] - p.x, mission[3] - p.z);
      let v = g.marker.set(mission[2], 2.45, mission[3]).project(g.view.camera);
      wp.hidden = dist < 4;
      wp.style.top =
        (v.z < 1 ? Math.min(73, Math.max(22, (1 - v.y) * 50)) : 30) + "%";
      wp.style.left =
        (v.z < 1
          ? Math.min(94, Math.max(6, (v.x + 1) * 50))
          : v.x < 0
            ? 94
            : 6) + "%";
      wp.textContent = "◇ " + Math.round(dist) + " m";
    }
    if (this.msgTime > 0 && (this.msgTime -= dt) <= 0)
      n.toast.classList.remove("on");
  }
}
