import * as T from "three";
import { ground } from "./world.js";
export class View {
  constructor(canvas, opt) {
    this.opt = opt;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene = new T.Scene();
    this.scene.fog = new T.FogExp2(0x574d69, 0.012);
    this.camera = new T.PerspectiveCamera(62, 1, 0.09, 240);
    this.scene.add(new T.HemisphereLight(0xe4ddef, 0x827e8c, 1.55));
    const moon = new T.DirectionalLight(0xffddd1, 1.7);
    moon.position.set(-24, 36, -36);
    this.scene.add(moon);
    const rim = new T.DirectionalLight(0xafd8f4, 0.84);
    rim.position.set(12, 12, 22);
    this.scene.add(rim);
    this.sky = new T.Mesh(
      new T.SphereGeometry(206, 40, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { fx: { value: 1 } },
        vertexShader:
          "varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `
  varying vec3 dir;uniform float fx;
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.23,113.57)))*14231.734);}
  void main(){vec3 d=normalize(dir);float h=max(0.,d.y);
   vec3 low=vec3(.51,.292,.31),mid=vec3(.193,.197,.34),top=vec3(.037,.062,.125);
   vec3 c=mix(low,mid,smoothstep(-.13,.27,d.y));c=mix(c,top,smoothstep(.12,.68,h));
   vec3 lunar=normalize(vec3(.235,.205,-1.));float md=length(d-lunar);
   c+=vec3(.27,.105,.064)*exp(-md*6.)*fx;
   float disc=1.-smoothstep(.064,.066,md);
   vec2 q=d.xz*6.+vec2(d.y*9.,0.);
   float stripe=.91+.09*sin(d.y*1300.);c=mix(c,vec3(1.,.70,.54)*stripe,disc);
   vec2 uv=vec2(atan(d.z,d.x),asin(d.y))*170.;float star=hash(floor(uv));float sp=1.-smoothstep(.01,.18,length(fract(uv)-.5));c+=vec3(.69,.73,.79)*sp*step(.96,star)*smoothstep(.06,.4,h)*fx;
   gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.goal = new T.Vector3();
    this.aim = new T.Vector3();
    this.pivot = new T.Vector3();
    this.dir = new T.Vector3();
    this.shadow = new T.Mesh(
      new T.CircleGeometry(0.56, 20),
      new T.MeshBasicMaterial({
        color: 0x171a28,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
    this.traces = Array.from({ length: 5 }, () => {
      const geo = new T.BufferGeometry();
      geo.setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(6), 3),
      );
      const line = new T.Line(
        geo,
        new T.LineBasicMaterial({
          color: "#ffd4a2",
          transparent: true,
          opacity: 0.85,
        }),
      );
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      return { line, t: 0 };
    });
    this.nextTrace = 0;
    this.resize();
    addEventListener("resize", () => this.resize());
  }
  resize() {
    const r = this.renderer;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5) * this.opt.resolution);
    r.setSize(innerWidth, innerHeight, false);
    this.sky.material.uniforms.fx.value = +this.opt.effects;
  }
  menu(time) {
    const x = 1.0 + Math.sin(time * 0.035) * 0.32;
    this.camera.position.set(x, 1.62, 42);
    this.camera.lookAt(-8, 4, -24);
    this.camera.fov = 61;
    this.camera.updateProjectionMatrix();
    this.sky.position.copy(this.camera.position);
    this.shadow.visible = false;
  }
  follow(p, yaw, pitch, aim, vehicle, dt, world, snap = false) {
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw),
      rightX = Math.cos(yaw),
      rightZ = Math.sin(yaw),
      dist = vehicle ? 7.6 : aim ? 2.15 : 4.35,
      side = vehicle ? 0 : aim ? 0.64 : 0.49;
    this.pivot.set(p.x, p.y + (vehicle ? 1.7 : 1.48), p.z);
    const len = dist * Math.cos(pitch);
    this.goal.set(
      p.x - dx * len + rightX * side,
      this.pivot.y + dist * Math.sin(pitch) + 0.24,
      p.z - dz * len + rightZ * side,
    );
    this.dir.copy(this.goal).sub(this.pivot);
    const total = this.dir.length();
    this.dir.normalize();
    for (let r = 0.23; r <= total; r += 0.18) {
      const xx = this.pivot.x + this.dir.x * r,
        yy = this.pivot.y + this.dir.y * r,
        zz = this.pivot.z + this.dir.z * r;
      if (world.blocked(xx, zz, 0.13, yy)) {
        this.goal
          .copy(this.pivot)
          .addScaledVector(this.dir, Math.max(0.15, r - 0.24));
        break;
      }
    }
    this.goal.y = Math.max(0.36, this.goal.y);
    this.camera.position.lerp(this.goal, snap ? 1 : 1 - Math.exp(-20 * dt));
    // Snap inward when a wall enters the spring between camera and player.
    this.dir.copy(this.camera.position).sub(this.pivot);
    if (this.dir.lengthSq() > this.goal.distanceToSquared(this.pivot) + 0.02)
      this.camera.position.copy(this.goal);
    this.aim.set(
      this.pivot.x + dx * 5 + rightX * side,
      this.pivot.y - 0.14 - Math.sin(pitch) * 5,
      this.pivot.z + dz * 5 + rightZ * side,
    );
    this.camera.lookAt(this.aim);
    let f = T.MathUtils.damp(
      this.camera.fov,
      vehicle ? 68 : aim ? 47 : 62,
      12,
      dt,
    );
    if (Math.abs(f - this.camera.fov) > 0.001) {
      this.camera.fov = f;
      this.camera.updateProjectionMatrix();
    }
    this.sky.position.copy(this.camera.position);
    this.shadow.position.set(p.x, world.support(p.x, p.z, p.y) + 0.125, p.z);
    this.shadow.visible = this.opt.shadows && !vehicle;
    this.shadow.scale.setScalar(
      Math.max(0.55, 1 - (p.y - ground(p.x, p.z)) * 0.2),
    );
  }
  trace(a, b) {
    if (!this.opt.effects) return;
    const t = this.traces[this.nextTrace++ % this.traces.length],
      pos = t.line.geometry.attributes.position;
    pos.setXYZ(0, a.x, a.y, a.z);
    pos.setXYZ(1, b.x, b.y, b.z);
    pos.needsUpdate = true;
    t.t = 0.09;
    t.line.visible = true;
  }
  draw(dt) {
    for (const t of this.traces)
      if (t.t > 0 && (t.t -= dt) <= 0) t.line.visible = false;
    this.renderer.render(this.scene, this.camera);
  }
}
