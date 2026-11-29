import * as T from "three";
import { loadAssets } from "./assets.js";
import { Actor } from "./actors.js";
import { World, crates, ground } from "./world.js";
import { View } from "./view.js";
import { Fleet } from "./vehicles.js";
import { Population } from "./ai.js";
import { Combat } from "./combat.js";
import { Sound } from "./audio.js";
import {
  fresh,
  options,
  readSave,
  save,
  count,
  add,
  take,
  items,
} from "./state.js";
import { UI } from "./ui.js";
class Game {
  constructor() {
    this.opt = options();
    this.canvas = document.querySelector("#world");
    this.sound = new Sound(this.opt);
    this.ui = new UI(this);
    this.view = new View(this.canvas, this.opt);
    this.keys = new Set();
    this.marker = new T.Vector3();
    this.clock = new T.Clock();
    this.elapsed = 0;
    this.pitch = 0.13;
    this.yaw = 0;
    this.fps = 60;
    this.frameTime = 0;
    this.frameCount = 0;
    this.aiming = false;
    this.started = false;
    this.auto = 0;
    this.stepTime = 0;
    this.vertical = 0;
    this.jump = false;
    this.grounded = true;
    this.running = false;
    this.hudTime = 0;
    this.bind();
  }
  async init() {
    await loadAssets((n) => {
      document.querySelector("#percent").textContent =
        Math.round(n * 100) + "%";
      document.querySelector(".loadtrack i").style.width = n * 100 + "%";
    });
    this.world = new World(this.view.scene);
    this.fleet = new Fleet(this.view.scene);
    this.world.stream(0, 36, 90);
    this.posterActor = new Actor("BlueSoldier_Male", 1.95);
    this.posterActor.root.position.set(1.96, 0, 39.4);
    this.posterActor.root.rotation.y = -2.75;
    this.posterActor.equip("rifle");
    this.view.scene.add(this.posterActor.root);
    this.posterActor.update(0.32);
    this.view.menu(0);
    this.view.draw(0);
    this.ui.loaded();
    this.loop();
  }
  start(resume) {
    if (this.started) return;
    this.posterActor.root.removeFromParent();
    this.sound.start();
    this.s = (resume && readSave()) || fresh();
    const s = this.s;
    this.player = new Actor("Casual3_Female");
    this.view.scene.add(this.player.root);
    this.player.root.position.set(s.x, Math.max(0, ground(s.x, s.z)), s.z);
    this.player.root.rotation.y = Math.PI - s.yaw;
    this.pop = new Population(this.view.scene, s);
    this.combat = new Combat(this);
    this.fleet.restore(s);
    for (const [id, open] of Object.entries(s.doors))
      this.world.setDoor(id, open);
    for (const c of crates) this.markCrate(c);
    if (s.riding) {
      const v = this.fleet.list.find((v) => v.id === s.riding);
      if (v) this.fleet.enter(v, this.player);
    }
    this.yaw = s.yaw;
    this.started = true;
    this.ui.begin();
    this.world.stream(s.x, s.z, this.opt.range);
    this.view.follow(
      this.player.root.position,
      this.yaw,
      this.pitch,
      false,
      !!this.fleet.current,
      1,
      this.world,
      true,
    );
    this.nearest();
    this.persist();
    this.ui.notify(
      resume
        ? "Transmissão retomada."
        : "Lia está junto ao posto médico. Aproxime-se e pressione E.",
    );
  }
  home() {
    if (this.started) this.persist();
    location.reload();
  }
  persist() {
    if (!this.started) return;
    this.s.yaw = this.yaw;
    this.s.riding = this.fleet.current?.id ?? null;
    if (!save(this.s) && !this.saveWarning) {
      this.saveWarning = true;
      this.ui.notify("O navegador bloqueou o salvamento local.");
    }
  }
  changed() {
    this.ui.refresh();
    this.persist();
  }
  release() {
    this.keys.clear();
    this.aiming = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.sound.drive(0, false);
  }
  capture() {
    if (!this.started || this.ui.mode !== "play") return;
    const p = this.canvas.requestPointerLock?.();
    if (p?.catch) p.catch(() => {});
  }
  bind() {
    const g = this;
    window.addEventListener("keydown", (e) => {
      const k = e.code,
        mode = g.ui.mode;
      if (
        ["Tab", "Space", "Escape", "ArrowUp", "ArrowDown"].includes(k) &&
        g.started
      )
        e.preventDefault();
      if (e.repeat) return;
      if (k === "Escape") {
        if (mode === "play") g.ui.pause();
        else if (mode !== "home") g.ui.back();
        return;
      }
      if (mode === "inventory" && k === "Tab") {
        g.ui.close();
        return;
      }
      if (mode !== "play") return;
      g.sound.start();
      g.keys.add(k);
      if (k === "ShiftLeft" || k === "ShiftRight") g.running = !g.running;
      if (k === "Space" && !g.fleet.current && g.grounded) {
        g.vertical = 5.65;
        g.jump = true;
        g.grounded = false;
        g.player.play("Jump", 1.35, true, true);
      }
      if (k === "Tab") {
        g.ui.invPick = -1;
        g.ui.inventory();
      }
      if (k === "KeyE") g.interact();
      if (k === "KeyR") g.combat.reload();
      if (/^Digit[1-9]$/.test(k)) g.select(+k.slice(-1) - 1);
    });
    window.addEventListener("keyup", (e) => g.keys.delete(e.code));
    window.addEventListener("mousemove", (e) => {
      if (
        g.ui.mode !== "play" ||
        (!document.pointerLockElement && !(e.buttons & 3))
      )
        return;
      g.yaw += e.movementX * 0.0025 * g.opt.sensitivity;
      g.pitch = T.MathUtils.clamp(
        g.pitch + e.movementY * 0.002 * g.opt.sensitivity,
        -0.52,
        0.87,
      );
    });
    this.canvas.addEventListener("mousedown", (e) => {
      if (g.ui.mode !== "play") return;
      g.sound.start();
      g.capture();
      if (e.button === 2)
        g.aiming =
          !!items[g.s.slots[g.s.selected]?.id]?.mag && !g.fleet.current;
      if (e.button === 0) g.combat.attack();
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) g.aiming = false;
    });
    this.canvas.oncontextmenu = (e) => e.preventDefault();
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        if (g.ui.mode === "play") {
          e.preventDefault();
          g.select((g.s.selected + (e.deltaY > 0 ? 1 : 8)) % 9);
        }
      },
      { passive: false },
    );
    window.addEventListener("blur", () => {
      if (g.ui.mode === "play") g.ui.pause();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && g.ui.mode === "play") g.ui.pause();
    });
    window.addEventListener("pagehide", () => g.persist());
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && g.ui.mode === "play" && g.hadLock)
        g.ui.pause();
      g.hadLock = !!document.pointerLockElement;
    });
  }
  select(i) {
    if (this.combat.reloading) return;
    this.s.selected = i;
    this.aiming = false;
    this.changed();
  }
  markCrate(c) {
    const m = this.world.crateObjects.get(c.id);
    if (this.s.opened[c.id]?.length === 0) {
      m.rotation.z = 0.17;
      m.scale.y = m.scale.x * 0.62;
    }
  }
  nearest() {
    if (this.fleet.current) {
      this.near = { kind: "exit", label: "Sair · " + this.fleet.current.name };
      return;
    }
    let nearest = null,
      best = Infinity;
    const p = this.player.root.position;
    const check = (kind, obj, x, z, dist, label) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > dist || d >= best) return;
      if (
        kind !== "door" &&
        kind !== "vehicle" &&
        d > 1.8 &&
        !this.world.sight(p.x, p.z, x, z, 1.45)
      )
        return;
      best = d;
      nearest = { kind, obj, label };
    };
    for (const f of this.pop.friends)
      check(
        "npc",
        f,
        f.a.root.position.x,
        f.a.root.position.z,
        3.1,
        "Conversar · " + f.name,
      );
    for (const c of crates)
      check("crate", c, c.x, c.z, 2.9, "Examinar · " + c.name);
    for (const d of this.world.doors)
      check(
        "door",
        d,
        d.x,
        d.z,
        2.55,
        (d.open ? "Fechar" : "Abrir") + " porta",
      );
    for (const v of this.fleet.list)
      check(
        "vehicle",
        v,
        v.root.position.x,
        v.root.position.z,
        v.boat ? 5.8 : 3.45,
        "Entrar · " + v.name,
      );
    check("tower", null, 43, -73, 3.3, "Operar transmissor");
    this.near = nearest;
  }
  interact() {
    this.nearest();
    const c = this.near;
    if (!c) return;
    const o = c.obj,
      s = this.s;
    if (c.kind === "exit") {
      if (this.fleet.exit(s, this.player, this.world)) {
        this.sound.drive(0, false);
        this.nearest();
        this.persist();
      } else
        this.ui.notify("Aproxime-se de uma margem livre para desembarcar.");
      return;
    }
    if (c.kind === "vehicle") {
      this.fleet.enter(o, this.player);
      this.aiming = false;
      this.yaw = Math.atan2(
        Math.sin(o.root.rotation.y),
        -Math.cos(o.root.rotation.y),
      );
      this.persist();
      return;
    }
    this.player.play("PickUp", 2.3, true, true);
    if (c.kind === "door") {
      if (
        o.open &&
        Math.abs(this.player.root.position.z - o.z) < 0.52 &&
        Math.abs(this.player.root.position.x - o.x) < 1.45
      ) {
        this.ui.notify("Dê um passo para fora da passagem.");
        return;
      }
      this.world.setDoor(o.id, !o.open);
      s.doors[o.id] = o.open;
      this.sound.play("reload");
      this.persist();
      return;
    }
    if (c.kind === "npc") this.talk(o);
    if (c.kind === "crate") this.container(o);
    if (c.kind === "tower") {
      if (s.quest === 3) {
        s.quest = 4;
        this.sound.play("radio");
        this.changed();
        this.ui.dialog(
          "victory",
          "FM 88.4 · Sinal recebido",
          "Santa Íria está no ar.",
          '<p class="bodytext">O chiado cede. Do outro lado do canal, uma voz responde: “Abrigo Santa Íria, estamos ouvindo.”</p><p class="hint">Missão principal concluída · ' +
            s.kills +
            " infectados derrotados</p>",
          [["Continuar explorando", () => this.ui.close(), "primary"]],
        );
      } else
        this.ui.notify(
          s.quest === 4
            ? "O sinal do abrigo segue no ar."
            : "O transmissor precisa do reparo de Bento.",
        );
    }
  }
  container(c) {
    const s = this.s;
    if (!s.opened[c.id]) s.opened[c.id] = c.loot.map(([id, n]) => ({ id, n }));
    let remaining = s.opened[c.id];
    this.persist();
    const grab = (idx) => {
      const entries = idx === -1 ? remaining.slice() : [remaining[idx]];
      const names = [];
      for (const it of entries) {
        if (!add(s, it.id, it.n)) {
          this.ui.notify("Mochila cheia.");
          break;
        }
        names.push(items[it.id].name);
        remaining.splice(remaining.indexOf(it), 1);
        if (it.id === "fuse" && s.quest === 1) s.quest = 2;
      }
      if (names.length) {
        this.sound.play("loot");
        this.ui.notify("Coletado · " + names.join(", "));
      }
      this.markCrate(c);
      this.changed();
      if (remaining.length) this.container(c);
      else this.ui.close();
    };
    this.ui.dialog(
      "crate",
      "Suprimentos",
      c.name,
      remaining.length
        ? ""
        : '<p class="bodytext">Você já recolheu os suprimentos daqui.</p>',
      [
        ...remaining.map((it, i) => [
          "Recolher " + items[it.id].name + " ×" + it.n,
          () => grab(i),
        ]),
        ...(remaining.length
          ? [["Recolher tudo", () => grab(-1), "primary"]]
          : []),
        ["Fechar", () => this.ui.close()],
      ],
    );
  }
  talk(f, line = "") {
    const s = this.s,
      actions = [];
    let msg = "";
    if (f.id === "lia") {
      msg =
        "Ouvi alguém na frequência antiga. A antena ainda está de pé, mas o fusível queimou. O Mercado Aurora guardava peças no depósito.";
      if (s.quest === 0)
        actions.push([
          "Onde encontro a peça?",
          () => {
            s.quest = count(s, "fuse") ? 2 : 1;
            this.changed();
            this.talk(
              f,
              "Siga a avenida para o norte e vire à esquerda na primeira rua transversal. A caixa fica dentro do mercado. Pegue a pistola no armário do abrigo antes de sair.",
            );
          },
        ]);
      else
        msg =
          s.quest === 4
            ? "Voltei a ouvir vozes. Fazia noites que a cidade não parecia tão grande."
            : "Bento consegue reparar o circuito. Procure a oficina com a placa verde.";
      actions.push([
        "Trocar 1 alimento por 1 curativo",
        () => {
          if (take(s, "food")) {
            if (!add(s, "med", 1)) {
              add(s, "food", 1);
              return;
            }
            this.changed();
            this.talk(f, "Pronto. Guarde o curativo para a volta.");
          }
        },
        "",
        count(s, "food") < 1,
      ]);
    }
    if (f.id === "bento") {
      msg =
        "Se a luz vermelha no alto da torre está piscando, ainda dá para transmitir. Só preciso de um fusível.";
      if (s.quest === 2 && count(s, "fuse"))
        actions.push([
          "Entregar fusível e reparar circuito",
          () => {
            take(s, "fuse");
            s.quest = 3;
            add(s, "ammo", 10);
            this.changed();
            this.talk(
              f,
              "Feito. Leve estas dez células. O transmissor fica na base da torre ao norte. Ligue o painel e fale devagar.",
            );
          },
        ]);
      if (s.quest >= 3)
        msg =
          "O rádio está alinhado em 88.4. Já consigo ouvir o retorno daqui.";
      actions.push([
        "Perguntar sobre o carro",
        () =>
          this.talk(
            f,
            "O sedã cor de cobre está na avenida ao lado da oficina. Use E junto à porta. Espaço freia. Guarde distância das esquinas.",
          ),
      ]);
    }
    if (f.id === "iris") {
      msg =
        "Deixei uma bolsa de campo entre as árvores do parque. O antibiótico faz falta no posto.";
      if (s.side === 0)
        actions.push([
          "Aceitar busca no parque",
          () => {
            s.side = 1;
            this.changed();
            this.talk(
              f,
              "Siga para sudeste, até a clareira perto das árvores. A bolsa está numa caixa baixa.",
            );
          },
        ]);
      if (s.side === 1 && count(s, "serum"))
        actions.push([
          "Entregar antibiótico",
          () => {
            take(s, "serum");
            s.side = 2;
            add(s, "ammo", 20);
            this.changed();
            this.talk(
              f,
              "Você salvou minha ronda. Vinte células, como prometido.",
            );
          },
        ]);
      if (s.side === 2)
        msg =
          "A medicação já chegou ao posto. Hoje a ronda vai ser mais tranquila.";
    }
    actions.push(["Voltar à exploração", () => this.ui.close()]);
    this.ui.dialog(
      "dialogue",
      f.role,
      f.name,
      '<p class="bodytext">“' + (line || msg) + "”</p>",
      actions,
    );
  }
  hurt(n) {
    if (this.s.hp <= 0 || (this.fleet.current && !this.fleet.current.boat))
      return;
    this.s.hp = Math.max(0, this.s.hp - n);
    this.player.hit();
    this.sound.play("hit");
    if (!this.s.hp) {
      this.player.play("Death", 1.25, true, true);
      this.persist();
      this.release();
      this.ui.mode = "dying";
      this.deathTime = 1.65;
    } else this.persist();
  }
  movement(dt) {
    const p = this.player.root.position,
      s = this.s,
      f = (this.keys.has("KeyW") ? 1 : 0) - (this.keys.has("KeyS") ? 1 : 0),
      r = (this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("KeyA") ? 1 : 0);
    this.player.setAim(this.aiming);
    const amount = Math.hypot(f, r),
      run = !!(amount && this.running && !this.aiming && s.stamina > 1);
    if (run) s.stamina = Math.max(0, s.stamina - 10 * dt);
    else s.stamina = Math.min(100, s.stamina + 8 * dt);
    if (s.stamina < 1) this.running = false;
    let moved = false;
    if (amount) {
      const a = Math.sin(this.yaw),
        b = Math.cos(this.yaw),
        dx = (a * f + b * r) / amount,
        dz = (-b * f + a * r) / amount,
        speed = run ? 6.1 : this.aiming ? 2.1 : 3.25,
        ox = p.x,
        oz = p.z;
      this.world.move(p, dx * speed * dt, dz * speed * dt, 0.32, p.y);
      if (this.fleet.blocked(p.x, p.z, 0.3)) {
        p.x = ox;
        p.z = oz;
      }
      moved = Math.hypot(p.x - ox, p.z - oz) > 0.005;
      if (moved || this.aiming)
        this.player.look(
          this.aiming ? Math.atan2(a, -b) : Math.atan2(dx, dz),
          dt,
        );
    } else if (this.aiming)
      this.player.look(Math.atan2(Math.sin(this.yaw), -Math.cos(this.yaw)), dt);
    const floor = this.world.support(p.x, p.z, p.y);
    if (this.jump || p.y > floor + 0.065) {
      this.grounded = false;
      this.vertical -= 14.3 * dt;
      p.y += this.vertical * dt;
      if (p.y <= floor) {
        p.y = floor;
        this.jump = false;
        this.grounded = true;
        this.vertical = 0;
      }
    } else {
      p.y = floor;
      this.vertical = 0;
      this.grounded = true;
    }
    if (!this.jump)
      this.player.play(
        moved
          ? (run ? "Run" : "Walk") +
              (items[s.slots[s.selected]?.id]?.mag ? "_Carry" : "")
          : "Idle",
        run ? 1.32 : moved ? 1.27 : 1,
      );
    if (moved && !this.jump) {
      this.stepTime -= dt;
      if (this.stepTime <= 0) {
        this.sound.play("step");
        this.stepTime = run ? 0.27 : 0.4;
      }
    }
    s.x = p.x;
    s.z = p.z;
  }
  tick(dt) {
    let s = this.s,
      p = this.player.root.position;
    this.combat.update(dt);
    if (this.fleet.current)
      this.fleet.update(s, this.keys, dt, this.world, this.player, this.sound);
    else this.movement(dt);
    this.player.update(dt);
    this.world.stream(p.x, p.z, this.opt.range);
    for (const v of this.fleet.list)
      v.root.visible =
        v.root.position.distanceToSquared(p) < this.opt.range * this.opt.range;
    this.pop.update(
      dt,
      this.elapsed,
      this.player,
      this.world,
      this.view.camera,
      (n) => this.hurt(n),
      this.sound,
      Math.hypot(p.x - 5, p.z - 37) < 8,
      this.opt.range,
    );
    this.view.follow(
      p,
      this.yaw,
      this.pitch,
      this.aiming,
      !!this.fleet.current,
      dt,
      this.world,
    );
    this.auto += dt;
    if (this.auto >= 3) {
      this.persist();
      this.auto = 0;
    }
    this.hudTime -= dt;
    if (this.hudTime <= 0) {
      this.nearest();
      this.ui.paint(0.09, this.fps);
      this.hudTime = 0.09;
    }
  }
  loop = () => {
    requestAnimationFrame(this.loop);
    let raw = this.clock.getDelta(),
      dt = Math.min(raw, 0.12);
    this.elapsed += dt;
    this.frameTime += raw;
    this.frameCount++;
    if (this.frameTime >= 0.7) {
      this.fps = Math.round(this.frameCount / this.frameTime);
      this.frameTime = 0;
      this.frameCount = 0;
    }
    if (!this.started) this.view.menu(this.elapsed);
    else if (this.ui.mode === "play") {
      while (dt > 0.00001 && this.ui.mode === "play") {
        let h = Math.min(dt, 1 / 40);
        this.tick(h);
        dt -= h;
      }
    } else if (this.ui.mode === "dying") {
      this.player.update(dt);
      this.deathTime -= dt;
      if (this.deathTime <= 0)
        this.ui.dialog(
          "death",
          "Transmissão interrompida",
          "O sinal se perdeu.",
          '<p class="bodytext">A última transmissão terminou em ' +
            this.world.district(this.s.x, this.s.z) +
            ".</p>",
          [["Voltar ao menu", () => this.home(), "primary"]],
        );
    }
    this.view.draw(Math.min(raw, 0.12));
  };
}
try {
  const game = new Game();
  if (new URLSearchParams(location.search).has("diagnostico"))
    window.nocturne = game;
  game.init().catch(fail);
} catch (e) {
  fail(e);
}
function fail(e) {
  console.error(e);
  document.querySelector("#loading").textContent =
    "Não foi possível iniciar o jogo. Abra por um servidor HTTP com WebGL habilitado. " +
    e.message;
}
