import * as T from "three";
import { clone } from "../vendor/SkeletonUtils.js";
import { models, model } from "./assets.js";
export class Actor {
  constructor(name, height = 1.86) {
    const src = models.get(name);
    this.root = new T.Group();
    this.rig = clone(src.scene);
    this.rig.scale.setScalar(height / 3.2);
    this.root.add(this.rig);
    this.mixer = new T.AnimationMixer(this.rig);
    this.clips = new Map(
      src.animations.map((c) => [c.name, this.mixer.clipAction(c)]),
    );
    this.materials = [];
    this.rig.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.frustumCulled = false;
        o.material = new T.MeshLambertMaterial({
          vertexColors: true,
          side: T.DoubleSide,
        });
        this.materials.push(o.material);
      }
      if (o.isBone && o.name.replace(/[^a-z]/gi, "").toLowerCase() === "fistr")
        this.hand = o;
    });
    this.lock = 0;
    this.flash = 0;
    this.play("Idle");
    if (name === "Casual3_Female") {
      const arm = (t) =>
        /^(ShoulderR|UpperArmR|LowerArmR|FistR)\./.test(t.name);
      const shot = src.animations.find((c) => c.name === "Shoot_OneHanded");
      const pose = new T.AnimationClip(
        "Arma em mira",
        shot.duration,
        shot.tracks.filter(arm),
      );
      this.aimAction = this.mixer.clipAction(pose);
      for (const clip of src.animations.filter((c) =>
        ["Idle", "Walk_Carry", "Run_Carry"].includes(c.name),
      )) {
        const lower = new T.AnimationClip(
          clip.name + "Aim",
          clip.duration,
          clip.tracks.filter((t) => !arm(t)),
        );
        this.clips.set(lower.name, this.mixer.clipAction(lower));
      }
    }
  }
  play(name, speed = 1, once = false, force = false) {
    if (this.lock > 0 && !force) return;
    if (this.aimActive && this.clips.has(name + "Aim")) name += "Aim";
    const action = this.clips.get(name);
    if (!action) return;
    if (action === this.action && !once) {
      action.timeScale = speed;
      return;
    }
    const last = this.action;
    action.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1);
    action.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
    action.clampWhenFinished = once;
    action.play();
    if (last && last !== action) last.crossFadeTo(action, 0.12, false);
    this.action = action;
    this.lock = once ? action.getClip().duration / speed : 0;
  }
  setAim(active) {
    active = !!active && !!this.aimAction && this.lock === 0;
    if (active === !!this.aimActive) return;
    this.aimActive = active;
    if (active) {
      this.aimAction.reset().setEffectiveWeight(1).play();
      this.aimAction.time = 0.2;
      this.aimAction.paused = true;
    } else this.aimAction.stop();
  }
  look(yaw, dt) {
    const diff = Math.atan2(
      Math.sin(yaw - this.root.rotation.y),
      Math.cos(yaw - this.root.rotation.y),
    );
    this.root.rotation.y += diff * (1 - Math.exp(-16 * dt));
  }
  hit() {
    this.flash = 0.16;
    for (const m of this.materials) m.emissive.setHex(0xaf5048);
    this.play("RecieveHit", 1.6, true, true);
  }
  update(dt) {
    this.lock = Math.max(0, this.lock - dt);
    this.mixer.update(dt);
    if (this.flash > 0 && (this.flash -= dt) <= 0)
      for (const m of this.materials) m.emissive.setHex(0);
  }
  equip(id) {
    if (this.equippedId === id) return;
    this.equippedId = id;
    if (this.held) this.held.removeFromParent();
    this.held = null;
    const data = {
      pistol: ["blaster-k", 0.42],
      rifle: ["blaster-a", 0.55],
      bat: ["canoe_paddle", 0.1],
      food: ["crop_carrot", 0.36],
      ammo: ["clip-small", 0.2],
    };
    if (!this.hand || !data[id]) return;
    const [key, h] = data[id];
    const item = model(key, h);
    this.hand.add(item);
    if (id === "pistol" || id === "rifle") {
      // The imported blasters point along -Z. This local pose aligns them with the authored shooting clip.
      item.quaternion.set(-0.574948, 0.125914, 0.055604, -0.806529);
      const grip = new T.Vector3(
        0,
        id === "pistol" ? 0.09 : 0.14,
        id === "pistol" ? 0.13 : 0.19,
      )
        .multiplyScalar(item.scale.x)
        .applyQuaternion(item.quaternion);
      item.position.copy(grip).multiplyScalar(-1);
    } else if (id === "bat") {
      item.rotation.set(0.25, 1.06, -0.24);
      item.position.set(0.54, 0.06, 0.16);
    } else {
      item.rotation.x = -0.75;
      item.position.set(0, 0.05, 0.04);
    }
    this.held = item;
  }
}
