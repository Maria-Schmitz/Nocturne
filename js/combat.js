import * as T from "three";
import { count, take, items } from "./state.js";
export class Combat {
  constructor(g) {
    this.g = g;
    this.cooldown = 0;
    this.event = null;
    this.origin = new T.Vector3();
    this.end = new T.Vector3();
    this.direction = new T.Vector3();
    this.center = new T.Vector3();
    this.closest = new T.Vector3();
    this.ray = new T.Ray();
    this.reloading = false;
  }
  attack() {
    const g = this.g,
      s = g.s;
    if (g.fleet.current || this.cooldown > 0 || this.event || s.hp <= 0) return;
    let id = s.slots[s.selected]?.id,
      def = items[id];
    if (id === "med" || id === "food") {
      if (
        (id === "med" && s.hp >= 100) ||
        (id === "food" && s.stamina >= 100 && s.hp >= 100)
      ) {
        g.ui.notify("Você já está recuperado.");
        return;
      }
      take(s, id);
      s.hp = Math.min(100, s.hp + (id === "med" ? 44 : 9));
      s.stamina = Math.min(100, s.stamina + (id === "food" ? 55 : 0));
      g.player.play("PickUp", 2, true, true);
      g.sound.play("loot");
      g.changed();
      this.cooldown = 0.42;
      return;
    }
    if (def?.mag) {
      if (s.mag[id] <= 0) {
        this.reload();
        return;
      }
      s.mag[id]--;
      g.player.play("Shoot_OneHanded", 2.1, true, true);
      g.sound.play("shot");
      const pos = g.player.root.position;
      g.pop.noise(pos.x, pos.z);
      const cam = g.view.camera;
      cam.getWorldDirection(this.direction);
      this.ray.set(cam.position, this.direction);
      this.end.copy(cam.position).addScaledVector(this.direction, def.reach);
      let best = null,
        closest = Infinity;
      for (const e of g.pop.enemies) {
        if (!e.a || !e.hp) continue;
        this.center.set(e.x, 1.07, e.z);
        this.ray.closestPointToPoint(this.center, this.closest);
        let dx = this.closest.x - e.x,
          dz = this.closest.z - e.z,
          d = this.closest.distanceTo(cam.position);
        if (
          d < closest &&
          d < def.reach &&
          dx * dx + dz * dz < 0.48 * 0.48 &&
          this.closest.y > 0.06 &&
          this.closest.y < 2.03 &&
          g.world.sight(pos.x, pos.z, e.x, e.z)
        ) {
          best = e;
          closest = d;
        }
      }
      if (best) {
        g.pop.hit(best, def.damage);
        this.end.set(best.x, 1.15, best.z);
      }
      this.origin.copy(pos);
      this.origin.y += 1.3;
      g.view.trace(this.origin, this.end);
      g.player.root.rotation.y = Math.atan2(Math.sin(g.yaw), -Math.cos(g.yaw));
      this.cooldown = def.interval;
      g.changed();
      return;
    }
    if (id && id !== "bat") {
      g.ui.notify("Selecione uma arma ou um espaço vazio para atacar.");
      return;
    }
    this.cooldown = def?.interval ?? 0.34;
    const yaw = Math.atan2(Math.sin(g.yaw), -Math.cos(g.yaw));
    g.player.root.rotation.y = yaw;
    g.player.play(def?.clip ?? "Punch", id ? 2.45 : 2.55, true, true);
    g.sound.play("swing");
    this.event = {
      time: id ? 0.16 : 0.11,
      perform: () => {
        const p = g.player.root.position,
          e = g.pop.target(p.x, p.z, yaw, def?.reach ?? 2.1, 0.99, g.world);
        if (e) {
          g.pop.hit(e, def?.damage ?? 19);
          g.sound.play("hit");
          g.persist();
        }
      },
    };
  }
  reload() {
    const g = this.g,
      s = g.s,
      id = s.slots[s.selected]?.id,
      def = items[id];
    if (!def?.mag || g.fleet.current || this.event || s.mag[id] >= def.mag)
      return;
    if (!count(s, "ammo")) {
      g.ui.notify("Sem células de reserva.");
      return;
    }
    this.reloading = true;
    this.cooldown = def.reload;
    g.player.play("PickUp", 1.25 / def.reload, true, true);
    g.sound.play("reload");
    g.ui.notify("Recarregando…");
    this.event = {
      time: def.reload,
      perform: () => {
        this.reloading = false;
        let n = Math.min(def.mag - s.mag[id], count(s, "ammo"));
        take(s, "ammo", n);
        s.mag[id] += n;
        g.changed();
        g.sound.play("reload");
      },
    };
  }
  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.event && (this.event.time -= dt) <= 0) {
      const fn = this.event.perform;
      this.event = null;
      fn();
    }
  }
}
