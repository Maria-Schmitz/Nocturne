import * as T from "three";
import { Actor } from "./actors.js";
import { npcs, ground } from "./world.js";
const clusters = [
  [-12, -13, 3],
  [35, -58, 4],
  [-43, -52, 3],
  [70, -43, 3],
];
const barGeo = new T.PlaneGeometry(0.8, 0.065),
  back = new T.MeshBasicMaterial({ color: 0x302731, depthTest: false }),
  front = new T.MeshBasicMaterial({ color: 0xe78c7d, depthTest: false });
export class Population {
  constructor(scene, s) {
    this.scene = scene;
    this.s = s;
    this.noiseTime = 0;
    this.friends = npcs.map((def, i) => {
      const a = new Actor(def.model);
      const record = s.people[def.id];
      a.root.position.set(record?.x ?? def.x, 0, record?.z ?? def.z);
      a.root.rotation.y = 2.8 - i;
      scene.add(a.root);
      return { ...def, a, phase: i * 2.5 };
    });
    this.enemies = [];
    clusters.forEach(([x, z, n], j) => {
      for (let i = 0; i < n; i++) {
        const id = "z" + j + "-" + i;
        if (s.dead[id]) continue;
        let xx = x + Math.cos(i * 2.4) * 3,
          zz = z + Math.sin(i * 2.4) * 2.9;
        this.enemies.push({
          id,
          x: xx,
          z: zz,
          homeX: xx,
          homeZ: zz,
          hp: 85,
          mode: "idle",
          timer: 1 + i * 0.52,
          bite: 0,
          hurt: 0,
          dying: 0,
          phase: i + j * 2,
          model: (i + j) % 2 ? "Zombie_Male" : "Zombie_Female",
          a: null,
          bar: null,
        });
      }
    });
  }
  spawn(e) {
    const a = (e.a = new Actor(e.model));
    a.root.position.set(e.x, 0, e.z);
    this.scene.add(a.root);
    e.bar = new T.Group();
    let b = new T.Mesh(barGeo, back),
      f = new T.Mesh(barGeo, front);
    f.position.z = 0.004;
    b.renderOrder = 2;
    f.renderOrder = 3;
    e.fill = f;
    e.bar.add(b, f);
    e.bar.position.y = 2.05;
    a.root.add(e.bar);
  }
  noise(x, z) {
    this.noiseX = x;
    this.noiseZ = z;
    this.noiseTime = 4;
  }
  hit(e, power) {
    if (e.hp <= 0) return;
    e.hp = Math.max(0, e.hp - power);
    e.a?.hit();
    e.hurt = 0.24;
    e.mode = "chase";
    if (!e.hp) {
      e.dying = 1.5;
      e.mode = "dead";
      this.s.dead[e.id] = true;
      this.s.kills++;
      e.a?.play("Death", 1.65, true, true);
      if (e.bar) e.bar.visible = false;
    }
  }
  target(x, z, yaw, reach, cone, world) {
    let best = null,
      score = Infinity;
    for (const e of this.enemies) {
      if (!e.a || !e.hp) continue;
      let dx = e.x - x,
        dz = e.z - z,
        d = Math.hypot(dx, dz);
      if (d > reach) continue;
      let angle = Math.abs(
        Math.atan2(
          Math.sin(Math.atan2(dx, dz) - yaw),
          Math.cos(Math.atan2(dx, dz) - yaw),
        ),
      );
      if (angle > cone || !world.sight(x, z, e.x, e.z)) continue;
      let val = angle * 9 + d * 0.2;
      if (val < score) {
        score = val;
        best = e;
      }
    }
    return best;
  }
  update(dt, time, player, world, camera, hurt, sound, safe, range) {
    const p = player.root.position;
    this.noiseTime -= dt;
    for (const f of this.friends) {
      const near = p.distanceToSquared(f.a.root.position) < range * range;
      f.a.root.visible = near;
      if (!near) continue;
      let inTalk = p.distanceToSquared(f.a.root.position) < 13;
      const angle = time * 0.26 + f.phase,
        xx = f.x + Math.sin(angle) * 0.8,
        zz = f.z + Math.cos(angle) * 0.6;
      let fp = f.a.root.position,
        dx = xx - fp.x,
        dz = zz - fp.z,
        d = Math.hypot(dx, dz);
      if (!inTalk && d > 0.22) {
        f.a.look(Math.atan2(dx, dz), dt);
        world.move(fp, (dx / d) * 0.42 * dt, (dz / d) * 0.42 * dt);
        f.a.play("Walk", 0.6);
      } else {
        if (inTalk) f.a.look(Math.atan2(p.x - fp.x, p.z - fp.z), dt);
        f.a.play("Idle");
      }
      f.a.update(dt);
      if (!this.s.people[f.id]) this.s.people[f.id] = {};
      this.s.people[f.id].x = fp.x;
      this.s.people[f.id].z = fp.z;
    }
    for (const e of this.enemies) {
      let dx = p.x - e.x,
        dz = p.z - e.z,
        d = Math.hypot(dx, dz);
      if (e.hp <= 0) {
        if (e.dying > 0 && e.a) {
          e.dying -= dt;
          e.a.update(dt);
          if (e.dying <= 0) e.a.root.removeFromParent();
        }
        continue;
      }
      if (d > Math.min(range, 40)) {
        if (e.a) e.a.root.visible = false;
        continue;
      }
      if (!e.a) this.spawn(e);
      e.a.root.visible = true;
      e.a.update(dt);
      e.bite -= dt;
      e.hurt -= dt;
      e.bar.visible = d < 16;
      e.bar.quaternion.copy(camera.quaternion);
      e.bar.rotateOnWorldAxis(UP, -e.a.root.rotation.y);
      e.fill.scale.x = e.hp / 85;
      e.fill.position.x = -0.4 * (1 - e.hp / 85);
      if (e.hurt > 0) continue;
      e.timer -= dt;
      let tx = e.homeX,
        tz = e.homeZ,
        pace = 0.65;
      const hears =
        this.noiseTime > 0 &&
        Math.hypot(this.noiseX - e.x, this.noiseZ - e.z) < 32;
      if (
        !safe &&
        (d < 9.5 || (e.mode === "chase" && d < 22)) &&
        world.sight(e.x, e.z, p.x, p.z)
      ) {
        e.mode = "chase";
        tx = p.x;
        tz = p.z;
        pace = 2.15;
        if (d < 1.45) {
          e.mode = "chase";
          if (e.bite <= 0) {
            e.bite = 1.4;
            e.strike = 0.22;
            e.a.play("Punch", 1.5, true, true);
            sound.play("growl");
          }
          pace = 0;
        }
      } else if (hears) {
        e.mode = "investigate";
        e.tx = this.noiseX;
        e.tz = this.noiseZ;
        e.timer = 5;
        tx = e.tx;
        tz = e.tz;
        pace = 1.35;
      } else if (e.mode === "investigate" && e.timer > 0) {
        tx = e.tx;
        tz = e.tz;
        pace = 1.35;
      } else {
        if ((e.mode !== "wander" && e.mode !== "idle") || e.timer <= 0) {
          e.mode = e.mode === "idle" ? "wander" : "idle";
          e.timer = e.mode === "idle" ? 2.4 : 4.6;
          e.phase += 1.91;
          e.tx = e.homeX + Math.sin(e.phase) * 3;
          e.tz = e.homeZ + Math.cos(e.phase) * 2;
        }
        tx = e.tx ?? e.homeX;
        tz = e.tz ?? e.homeZ;
        if (e.mode === "idle") pace = 0;
      }
      if (e.strike > 0 && (e.strike -= dt) <= 0 && d < 1.8 && !safe) hurt(9);
      let ax = tx - e.x,
        az = tz - e.z,
        dist = Math.hypot(ax, az);
      if (pace && dist > 0.22) {
        let rx = ax / dist,
          rz = az / dist;
        const pos = e.a.root.position;
        // Local spacing prevents a horde collapsing into one point.
        for (const other of this.enemies) {
          if (other === e || other.hp <= 0) continue;
          const sx = e.x - other.x,
            sz = e.z - other.z,
            sd = sx * sx + sz * sz;
          if (sd > 0.001 && sd < 0.85) {
            rx += (sx * 0.65) / sd;
            rz += (sz * 0.65) / sd;
          }
        }
        let l = Math.hypot(rx, rz) || 1;
        world.move(pos, (rx / l) * pace * dt, (rz / l) * pace * dt, 0.29);
        if (Math.hypot(pos.x - e.x, pos.z - e.z) < pace * dt * 0.12)
          world.move(pos, (-rz / l) * pace * dt, (rx / l) * pace * dt, 0.29);
        e.x = pos.x;
        e.z = pos.z;
        pos.y = Math.max(0, ground(e.x, e.z));
        e.a.look(Math.atan2(rx, rz), dt);
        e.a.play(pace > 1.6 ? "Run" : "Walk", pace > 1.6 ? 0.78 : 0.75);
      } else e.a.play("Idle");
    }
  }
}
const UP = new T.Vector3(0, 1, 0);
