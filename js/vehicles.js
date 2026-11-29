import * as T from "three";
import { mergeGeometries } from "../vendor/BufferGeometryUtils.js";
import { ground } from "./world.js";
import { model } from "./assets.js";
const mats = new Map();
function material(c, lit = false) {
  const k = c + lit;
  if (!mats.has(k))
    mats.set(
      k,
      lit
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshLambertMaterial({ color: c }),
    );
  return mats.get(k);
}
const cube = new T.BoxGeometry(1, 1, 1),
  wheel = new T.CylinderGeometry(0.38, 0.38, 0.25, 10);
function sedan(paint) {
  const root = new T.Group();
  function part(x, y, z, w, h, d, c, lit = false) {
    const m = new T.Mesh(cube, material(c, lit));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    root.add(m);
    return m;
  }
  part(0, 0.65, 0, 1.88, 0.55, 4.05, paint);
  part(0, 0.95, 0.98, 1.84, 0.13, 1.62, paint);
  part(0, 0.99, -1.52, 1.82, 0.15, 0.81, paint);
  part(0, 1.24, -0.22, 1.54, 0.6, 1.94, "#35485b");
  part(0, 1.57, -0.25, 1.62, 0.09, 1.62, paint);
  for (const s of [-1, 1]) {
    part(s * 0.79, 1.24, -0.2, 0.08, 0.62, 0.11, paint);
    part(s * 0.81, 1.19, 0.74, 0.08, 0.57, 0.1, paint);
    part(s * 0.81, 1.21, -1.13, 0.08, 0.58, 0.12, paint);
    part(s * 0.59, 0.77, 2.04, 0.46, 0.14, 0.035, "#f2cca2", true);
    part(s * 0.68, 0.76, -2.04, 0.33, 0.13, 0.035, "#b75558", true);
    for (const z of [-1.3, 1.28]) {
      const w = new T.Mesh(wheel, material("#262936"));
      w.rotation.z = Math.PI / 2;
      w.position.set(s * 0.88, 0.42, z);
      root.add(w);
    }
  }
  part(0, 0.48, 2.05, 1.9, 0.13, 0.1, "#828695");
  part(0, 0.74, 2.05, 0.56, 0.11, 0.04, "#303945");
  // The rigid panels share two draws per car, including the illuminated lenses.
  const parts = [[], []];
  for (const mesh of root.children) {
    mesh.updateMatrix();
    const geo = mesh.geometry.toNonIndexed();
    geo.applyMatrix4(mesh.matrix);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      mesh.material.color.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts[mesh.material.isMeshBasicMaterial ? 1 : 0].push(geo);
  }
  root.clear();
  for (const [i, geos] of parts.entries()) {
    const mat = i
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshLambertMaterial({ vertexColors: true });
    root.add(new T.Mesh(mergeGeometries(geos), mat));
    for (const geo of geos) geo.dispose();
  }
  return root;
}
export class Fleet {
  constructor(scene) {
    this.list = [
      ["sedan", "Sedã da oficina", -3, 19, -0.06, "#b56c5c"],
      ["van", "Carro da ronda", -41, -45, 2.93, "#63858d"],
      ["canoe", "Canoa do canal", 78, -40, 0, null],
    ].map(([id, name, x, z, yaw, c]) => {
      const root = c ? sedan(c) : model("canoe", 0.64);
      root.position.set(x, c ? 0 : -0.58, z);
      root.rotation.y = yaw;
      scene.add(root);
      return { id, name, root, boat: !c, speed: 0 };
    });
    this.current = null;
  }
  restore(s) {
    for (const v of this.list) {
      const a = s.vehicles[v.id];
      if (a) {
        v.root.position.x = a.x;
        v.root.position.z = a.z;
        v.root.rotation.y = a.yaw;
      }
    }
  }
  update(s, keys, dt, world, actor, sound) {
    const v = this.current;
    if (!v) return;
    let input = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
    const max = v.boat ? 6 : 15,
      accel = v.boat ? 4.5 : 8;
    v.speed = T.MathUtils.damp(
      v.speed,
      keys.has("Space") ? 0 : input * (input >= 0 ? max : max * 0.44),
      keys.has("Space") ? 8 : input ? (accel / max) * 1.9 : 1.3,
      dt,
    );
    v.root.rotation.y +=
      ((keys.has("KeyA") ? 1 : 0) - (keys.has("KeyD") ? 1 : 0)) *
      Math.min(1, Math.abs(v.speed) / 2) *
      Math.sign(v.speed) *
      dt *
      (v.boat ? 1.55 : 1.35);
    const p = v.root.position,
      dx = Math.sin(v.root.rotation.y) * v.speed * dt,
      dz = Math.cos(v.root.rotation.y) * v.speed * dt,
      bx = p.x,
      bz = p.z;
    if (
      v.boat ||
      !world.blocked(
        p.x + dx + Math.sin(v.root.rotation.y) * Math.sign(v.speed) * 1.45,
        p.z + dz + Math.cos(v.root.rotation.y) * Math.sign(v.speed) * 1.45,
        0.72,
      )
    )
      world.move(p, dx, dz, v.boat ? 0.38 : 0.9, 0, v.boat);
    if (
      Math.abs(v.speed) > 1 &&
      Math.hypot(p.x - bx, p.z - bz) < Math.hypot(dx, dz) * 0.3
    )
      v.speed = 0;
    if (!v.boat && this.blocked(p.x, p.z, 1.25)) {
      p.x = bx;
      p.z = bz;
      v.speed = 0;
    }
    if (!v.boat) p.y = ground(p.x, p.z);
    actor.root.position.set(p.x, v.boat ? -0.23 : p.y + 0.33, p.z);
    actor.root.rotation.y = v.root.rotation.y;
    s.x = p.x;
    s.z = p.z;
    const saved = (s.vehicles[v.id] ??= {});
    saved.x = p.x;
    saved.z = p.z;
    saved.yaw = v.root.rotation.y;
    sound.drive(v.speed, !v.boat);
  }
  enter(v, actor) {
    this.current = v;
    actor.root.visible = v.boat;
    actor.play("SitDown", 1, true, true);
  }
  exit(s, actor, world) {
    let v = this.current;
    if (!v) return false;
    const p = v.root.position;
    for (const dist of v.boat ? [2, 3, 4, 5, 6, 7, 8] : [2, 3])
      for (let i = 0; i < 8; i++) {
        const a = v.root.rotation.y + Math.PI / 2 + (i * Math.PI) / 4,
          x = p.x + Math.sin(a) * dist,
          z = p.z + Math.cos(a) * dist;
        if ((v.boat && x > 75.7 && x < 88.3) || world.blocked(x, z, 0.4))
          continue;
        actor.root.position.set(x, Math.max(0, ground(x, z)), z);
        actor.root.visible = true;
        actor.lock = 0;
        actor.play("Idle");
        s.x = x;
        s.z = z;
        this.current = null;
        v.speed = 0;
        return true;
      }
    return false;
  }
  blocked(x, z, r) {
    return this.list.some((v) => {
      if (v === this.current || v.boat) return false;
      const dx = x - v.root.position.x,
        dz = z - v.root.position.z,
        a = v.root.rotation.y;
      return (
        Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 0.94 + r &&
        Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 2 + r
      );
    });
  }
}
