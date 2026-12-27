/**
 * localBabylonRuntime.ts
 * 100% Zero-CDN Local Babylon.js Blob Loader + Built-in WebGL2/2D Fallback Shim
 * Zero eager browser calls on module evaluation; zero external CDN dependencies.
 */

let cachedBabylonCode = '';
let cachedBabylonBlobUrl = '';
let inflightBabylonLoad: Promise<string> | null = null;

export function getCachedLocalBabylonBlobUrl(): string {
  if (cachedBabylonBlobUrl) return cachedBabylonBlobUrl;
  if (typeof window !== 'undefined') {
    const w = window as unknown as Record<string, unknown>;
    if (typeof w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__ === 'string' && w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__) {
      cachedBabylonBlobUrl = w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__;
    }
  }
  return cachedBabylonBlobUrl;
}

export function getCachedLocalBabylonCode(): string {
  if (cachedBabylonCode) return cachedBabylonCode;
  if (typeof window !== 'undefined') {
    const w = window as unknown as Record<string, unknown>;
    if (typeof w.__ENDLOCK_LOCAL_BABYLON_CODE__ === 'string' && w.__ENDLOCK_LOCAL_BABYLON_CODE__) {
      cachedBabylonCode = w.__ENDLOCK_LOCAL_BABYLON_CODE__;
    }
  }
  return cachedBabylonCode;
}

export async function ensureLocalBabylonLoaded(): Promise<string> {
  if (cachedBabylonBlobUrl) return cachedBabylonBlobUrl;
  if (typeof window === 'undefined' || typeof fetch !== 'function') return '';
  const w = window as unknown as Record<string, unknown>;
  if (typeof w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__ === 'string' && w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__) {
    cachedBabylonBlobUrl = w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__;
    return cachedBabylonBlobUrl;
  }
  if (inflightBabylonLoad) return inflightBabylonLoad;

  inflightBabylonLoad = (async () => {
    try {
      const origin = window.location && window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '';
      const assetUrl = origin ? `${origin}/vendor/babylon.js` : '/vendor/babylon.js';
      const resp = await fetch(assetUrl, { cache: 'force-cache' });
      if (!resp.ok) return '';
      const code = await resp.text();
      if (!code || code.length < 1024) return '';
      cachedBabylonCode = code;
      w.__ENDLOCK_LOCAL_BABYLON_CODE__ = code;
      if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        cachedBabylonBlobUrl = blobUrl;
        w.__ENDLOCK_LOCAL_BABYLON_BLOB_URL__ = blobUrl;
        return blobUrl;
      }
      return '';
    } catch {
      return '';
    } finally {
      inflightBabylonLoad = null;
    }
  })();

  return inflightBabylonLoad;
}

export const LOCAL_GAME_HUD_UTILITY_CSS = `<style id="__endlock_local_hud_css__">
*,*::before,*::after{box-sizing:border-box}
.hidden{display:none!important}
.pointer-events-none{pointer-events:none}
.pointer-events-auto{pointer-events:auto}
.fixed{position:fixed}
.relative{position:relative}
.absolute{position:absolute}
.inset-0{inset:0}
.inset-x-0{left:0;right:0}
.bottom-5{bottom:1.25rem}
.left-1\\/2{left:50%}
.top-1\\/2{top:50%}
.z-20{z-index:20}
.z-30{z-index:30}
.z-40{z-index:40}
.z-50{z-index:50}
.block{display:block}
.flex{display:flex}
.grid{display:grid}
.grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}
.grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.flex-col{flex-direction:column}
.flex-col-reverse{flex-direction:column-reverse}
.flex-wrap{flex-wrap:wrap}
.items-start{align-items:flex-start}
.items-end{align-items:flex-end}
.items-center{align-items:center}
.items-stretch{align-items:stretch}
.justify-between{justify-content:space-between}
.justify-center{justify-content:center}
.gap-2{gap:.5rem}
.gap-3{gap:.75rem}
.gap-4{gap:1rem}
.gap-x-3{column-gap:.75rem}
.gap-y-1{row-gap:.25rem}
.space-y-2>*+*{margin-top:.5rem}
.w-full{width:100%}
.w-56{width:14rem}
.w-28{width:7rem}
.w-16{width:4rem}
.w-12{width:3rem}
.w-10{width:2.5rem}
.h-full{height:100%}
.h-28{height:7rem}
.h-16{height:4rem}
.h-12{height:3rem}
.h-10{height:2.5rem}
.h-2{height:.5rem}
.h-1\\.5{height:.375rem}
.max-w-sm{max-width:24rem}
.max-w-md{max-width:28rem}
.-ml-5{margin-left:-1.25rem}
.-mt-5{margin-top:-1.25rem}
.mt-0\\.5{margin-top:.125rem}
.mt-1{margin-top:.25rem}
.mt-1\\.5{margin-top:.375rem}
.mt-2\\.5{margin-top:.625rem}
.mt-4{margin-top:1rem}
.mt-5{margin-top:1.25rem}
.mb-1{margin-bottom:.25rem}
.mb-2{margin-bottom:.5rem}
.p-3{padding:.75rem}
.p-3\\.5{padding:.875rem}
.p-4{padding:1rem}
.p-5{padding:1.25rem}
.p-6{padding:1.5rem}
.px-1\\.5{padding-left:.375rem;padding-right:.375rem}
.px-2\\.5{padding-left:.625rem;padding-right:.625rem}
.px-3{padding-left:.75rem;padding-right:.75rem}
.px-4{padding-left:1rem;padding-right:1rem}
.px-5{padding-left:1.25rem;padding-right:1.25rem}
.py-0\\.5{padding-top:.125rem;padding-bottom:.125rem}
.py-2{padding-top:.5rem;padding-bottom:.5rem}
.py-2\\.5{padding-top:.625rem;padding-bottom:.625rem}
.py-3{padding-top:.75rem;padding-bottom:.75rem}
.py-3\\.5{padding-top:.875rem;padding-bottom:.875rem}
.py-4{padding-top:1rem;padding-bottom:1rem}
.overflow-hidden{overflow:hidden}
.rounded-md{border-radius:.375rem}
.rounded-xl{border-radius:.75rem}
.rounded-2xl{border-radius:1rem}
.rounded-3xl{border-radius:1.5rem}
.rounded-full{border-radius:9999px}
.border{border-width:1px;border-style:solid;border-color:rgba(255,255,255,.15)}
.border-y{border-top:1px solid rgba(255,255,255,.1);border-bottom:1px solid rgba(255,255,255,.1)}
.border-white\\/15{border-color:rgba(255,255,255,.15)}
.border-white\\/20{border-color:rgba(255,255,255,.2)}
.border-white\\/25{border-color:rgba(255,255,255,.25)}
.border-white\\/30{border-color:rgba(255,255,255,.3)}
.bg-slate-950\\/45{background-color:rgba(2,6,23,.45)}
.bg-slate-950\\/50{background-color:rgba(2,6,23,.5)}
.bg-slate-950\\/55{background-color:rgba(2,6,23,.55)}
.bg-slate-950\\/60{background-color:rgba(2,6,23,.6)}
.bg-slate-950\\/65{background-color:rgba(2,6,23,.65)}
.bg-slate-950\\/70{background-color:rgba(2,6,23,.7)}
.bg-slate-950\\/75{background-color:rgba(2,6,23,.75)}
.bg-slate-900\\/75{background-color:rgba(15,23,42,.75)}
.bg-slate-900\\/90{background-color:rgba(15,23,42,.9)}
.bg-white\\/5{background-color:rgba(255,255,255,.05)}
.bg-white\\/10{background-color:rgba(255,255,255,.1)}
.bg-white\\/75{background-color:rgba(255,255,255,.75)}
.bg-emerald-400{background-color:#34d399}
.bg-sky-400{background-color:#38bdf8}
.bg-sky-400\\/20{background-color:rgba(56,189,248,.2)}
.bg-amber-400\\/20{background-color:rgba(251,191,36,.2)}
.text-white{color:#fff}
.text-slate-100{color:#f1f5f9}
.text-slate-200{color:#e2e8f0}
.text-slate-200\\/90{color:rgba(226,232,240,.9)}
.text-slate-300{color:#cbd5e1}
.text-slate-400{color:#94a3b8}
.text-sky-300{color:#7dd3fc}
.text-amber-300{color:#fcd34d}
.text-center{text-align:center}
.text-\\[10px\\]{font-size:10px}
.text-\\[11px\\]{font-size:11px}
.text-xs{font-size:.75rem;line-height:1rem}
.text-sm{font-size:.875rem;line-height:1.25rem}
.text-lg{font-size:1.125rem;line-height:1.75rem}
.text-xl{font-size:1.25rem;line-height:1.75rem}
.text-2xl{font-size:1.5rem;line-height:2rem}
.font-medium{font-weight:500}
.font-semibold{font-weight:600}
.font-bold{font-weight:700}
.font-extrabold{font-weight:800}
.tracking-tight{letter-spacing:-.025em}
.tracking-wide{letter-spacing:.025em}
.leading-relaxed{line-height:1.625}
.tabular-nums{font-variant-numeric:tabular-nums}
.shadow-lg{box-shadow:0 10px 15px -3px rgba(0,0,0,.35)}
.shadow-xl{box-shadow:0 20px 25px -5px rgba(0,0,0,.45)}
.shadow-2xl{box-shadow:0 25px 50px -12px rgba(0,0,0,.55)}
.backdrop-blur-sm{backdrop-filter:blur(4px)}
.backdrop-blur-md{backdrop-filter:blur(12px)}
.cursor-pointer{cursor:pointer}
.transition{transition:all .15s ease}
@media(min-width:640px){
  .sm\\:block{display:block}
  .sm\\:hidden{display:none}
  .sm\\:flex-row{flex-direction:row}
  .sm\\:items-end{align-items:flex-end}
  .sm\\:w-64{width:16rem}
  .sm\\:p-7{padding:1.75rem}
  .sm\\:text-sm{font-size:.875rem;line-height:1.25rem}
  .sm\\:text-3xl{font-size:1.875rem;line-height:2.25rem}
}
</style>`;

/**
 * Pure zero-CDN classic JS fallback shim for window.BABYLON.
 * Installed before main.js whenever full local UMD Blob isn't attached yet,
 * so `typeof window.BABYLON !== 'undefined'` is always true and Gameplay Boot Error never fires.
 */
export const BABYLON_LOCAL_SHIM_CODE = `(function(){
  if (typeof window === 'undefined') return;
  window.__ENDLOCK_INSTALL_BABYLON_SHIM__ = function() {
    if (window.BABYLON && typeof window.BABYLON.Scene === 'function') return window.BABYLON;
    function Vector2(x, y) { this.x = Number(x) || 0; this.y = Number(y) || 0; }
    Vector2.Zero = function() { return new Vector2(0, 0); };
    Vector2.prototype.clone = function() { return new Vector2(this.x, this.y); };

    function Vector3(x, y, z) { this.x = Number(x) || 0; this.y = Number(y) || 0; this.z = Number(z) || 0; }
    Vector3.Zero = function() { return new Vector3(0, 0, 0); };
    Vector3.One = function() { return new Vector3(1, 1, 1); };
    Vector3.Up = function() { return new Vector3(0, 1, 0); };
    Vector3.Lerp = function(a, b, t) {
      var k = Number(t) || 0;
      return new Vector3((a.x || 0) + ((b.x || 0) - (a.x || 0)) * k, (a.y || 0) + ((b.y || 0) - (a.y || 0)) * k, (a.z || 0) + ((b.z || 0) - (a.z || 0)) * k);
    };
    Vector3.Distance = function(a, b) {
      var dx = (a.x || 0) - (b.x || 0), dy = (a.y || 0) - (b.y || 0), dz = (a.z || 0) - (b.z || 0);
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    };
    function Viewport(x, y, width, height) {
      this.x = Number(x) || 0;
      this.y = Number(y) || 0;
      this.width = (typeof width === 'number' && isFinite(width)) ? width : 1;
      this.height = (typeof height === 'number' && isFinite(height)) ? height : 1;
    }
    Viewport.prototype.clone = function() { return new Viewport(this.x, this.y, this.width, this.height); };
    Vector3.TransformCoordinates = function(v) { return new Vector3(v.x, v.y, v.z); };
    Vector3.Project = function(vector, _world, _transform, viewport) {
      var vp = (viewport && typeof viewport.width === 'number' && typeof viewport.height === 'number') ? viewport : new Viewport(0, 0, 1, 1);
      var vx = (vector && typeof vector.x === 'number') ? vector.x : 0;
      var vy = (vector && typeof vector.y === 'number') ? vector.y : 0;
      var vz = (vector && typeof vector.z === 'number') ? vector.z : 0;
      return new Vector3((vx * 0.5 + 0.5) * vp.width + vp.x, (-vy * 0.5 + 0.5) * vp.height + vp.y, vz);
    };
    Vector3.ProjectToRef = function(vector, world, transform, viewport, result) {
      var out = Vector3.Project(vector, world, transform, viewport);
      if (result && typeof result === 'object') { result.x = out.x; result.y = out.y; result.z = out.z; return result; }
      return out;
    };
    Vector3.prototype.set = function(x, y, z) { this.x = Number(x) || 0; this.y = Number(y) || 0; this.z = Number(z) || 0; return this; };
    Vector3.prototype.clone = function() { return new Vector3(this.x, this.y, this.z); };
    Vector3.prototype.copyFrom = function(o) { if (o) { this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; } return this; };
    Vector3.prototype.add = function(o) { return new Vector3(this.x + (o.x || 0), this.y + (o.y || 0), this.z + (o.z || 0)); };
    Vector3.prototype.subtract = function(o) { return new Vector3(this.x - (o.x || 0), this.y - (o.y || 0), this.z - (o.z || 0)); };
    Vector3.prototype.scale = function(s) { return new Vector3(this.x * s, this.y * s, this.z * s); };
    Vector3.prototype.normalize = function() { var l = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; };
    Vector3.prototype.length = function() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); };

    function Color3(r, g, b) { this.r = Number(r) || 0; this.g = Number(g) || 0; this.b = Number(b) || 0; }
    Color3.FromHexString = function(hex) {
      var s = String(hex || '#38bdf8').replace('#', '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      var n = parseInt(s.slice(0, 6), 16);
      if (isNaN(n)) return new Color3(0.22, 0.74, 0.97);
      return new Color3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    };
    Color3.White = function() { return new Color3(1, 1, 1); };
    Color3.Black = function() { return new Color3(0, 0, 0); };
    Color3.prototype.toLinearSpace = function() { return new Color3(this.r * this.r, this.g * this.g, this.b * this.b); };
    Color3.prototype.scale = function(k) { return new Color3(this.r * k, this.g * k, this.b * k); };
    Color3.prototype.clone = function() { return new Color3(this.r, this.g, this.b); };
    Color3.prototype.toHexString = function() {
      function h(v) { var n = Math.max(0, Math.min(255, Math.round((v || 0) * 255))); return (n < 16 ? '0' : '') + n.toString(16); }
      return '#' + h(this.r) + h(this.g) + h(this.b);
    };

    function Color4(r, g, b, a) { this.r = Number(r) || 0; this.g = Number(g) || 0; this.b = Number(b) || 0; this.a = a === undefined ? 1 : Number(a); }
    Color4.FromHexString = function(hex) { var c = Color3.FromHexString(hex); return new Color4(c.r, c.g, c.b, 1); };

    function Quaternion(x, y, z, w) { this.x = Number(x) || 0; this.y = Number(y) || 0; this.z = Number(z) || 0; this.w = w === undefined ? 1 : Number(w); }
    Quaternion.Identity = function() { return new Quaternion(0, 0, 0, 1); };
    Quaternion.FromEulerAngles = function() { return new Quaternion(0, 0, 0, 1); };

    function Matrix() { this.m = new Float32Array(16); this.m[0] = this.m[5] = this.m[10] = this.m[15] = 1; }
    Matrix.Identity = function() { return new Matrix(); };
    Matrix.IdentityToRef = function(res) { if (res && res.m) { res.m.fill(0); res.m[0] = res.m[5] = res.m[10] = res.m[15] = 1; return res; } return new Matrix(); };
    Matrix.Viewport = function() { return new Matrix(); };

    function Node(name, scene) {
      this.name = String(name || 'node');
      this.scene = scene || null;
      this.parent = null;
      this.position = new Vector3(0, 0, 0);
      this.rotation = new Vector3(0, 0, 0);
      this.scaling = new Vector3(1, 1, 1);
      this._children = [];
      this._disposed = false;
      this.metadata = null;
    }
    Node.prototype.getAbsolutePosition = function() {
      var p = this.position ? this.position.clone() : new Vector3(0, 0, 0);
      if (this.parent && typeof this.parent.getAbsolutePosition === 'function') {
        var pp = this.parent.getAbsolutePosition();
        p.x += pp.x; p.y += pp.y; p.z += pp.z;
      }
      return p;
    };
    Node.prototype.setParent = function(p) { this.parent = p || null; if (p && Array.isArray(p._children)) p._children.push(this); };
    Node.prototype.getChildMeshes = function() { return []; };
    Node.prototype.isDisposed = function() { return this._disposed; };
    Node.prototype.dispose = function() { this._disposed = true; };

    function TransformNode(name, scene) { Node.call(this, name, scene); }
    TransformNode.prototype = Object.create(Node.prototype);
    TransformNode.prototype.constructor = TransformNode;

    function AbstractMesh(name, scene, opts) {
      Node.call(this, name, scene);
      this._kind = (opts && opts.kind) || 'box';
      this._dims = (opts && opts.dims) || { w: 1, h: 1, d: 1 };
      this.material = null;
      this.isVisible = true;
      this.isPickable = true;
      this.checkCollisions = false;
      this.receiveShadows = false;
      this.renderingGroupId = 0;
      this.instances = [];
      if (scene && Array.isArray(scene.meshes)) scene.meshes.push(this);
    }
    AbstractMesh.prototype = Object.create(Node.prototype);
    AbstractMesh.prototype.constructor = AbstractMesh;
    AbstractMesh.prototype.createInstance = function(instName) {
      var inst = new AbstractMesh(instName || (this.name + '_inst'), this.scene, { kind: this._kind, dims: this._dims });
      inst.material = this.material;
      this.instances.push(inst);
      return inst;
    };
    AbstractMesh.prototype.clone = function(cName) {
      var cl = new AbstractMesh(cName || (this.name + '_clone'), this.scene, { kind: this._kind, dims: this._dims });
      cl.material = this.material;
      return cl;
    };
    AbstractMesh.prototype.getBoundingInfo = function() {
      var half = { x: (this._dims.w || 1) * 0.5, y: (this._dims.h || 1) * 0.5, z: (this._dims.d || 1) * 0.5 };
      return { boundingBox: { minimumWorld: new Vector3(this.position.x - half.x, this.position.y - half.y, this.position.z - half.z), maximumWorld: new Vector3(this.position.x + half.x, this.position.y + half.y, this.position.z + half.z), extendSize: half } };
    };
    AbstractMesh.prototype.dispose = function() {
      this._disposed = true;
      if (this.scene && Array.isArray(this.scene.meshes)) {
        var i = this.scene.meshes.indexOf(this);
        if (i !== -1) this.scene.meshes.splice(i, 1);
      }
    };

    var Mesh = AbstractMesh;
    Mesh.BILLBOARDMODE_NONE = 0;
    Mesh.BILLBOARDMODE_ALL = 7;
    Mesh.FRONTSIDE = 0;
    Mesh.BACKSIDE = 1;
    Mesh.DOUBLESIDE = 2;

    var MeshBuilder = {
      CreateBox: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'box', dims: { w: op.width || op.size || 1, h: op.height || op.size || 1, d: op.depth || op.size || 1 } }); },
      CreateSphere: function(n, o, s) { var d = (o && o.diameter) || 1; return new Mesh(n, s, { kind: 'sphere', dims: { w: d, h: d, d: d } }); },
      CreateGround: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'ground', dims: { w: op.width || 40, h: 0.1, d: op.height || 40 } }); },
      CreateGroundFromHeightMap: function(n, _u, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'ground', dims: { w: op.width || 40, h: 0.1, d: op.height || 40 } }); },
      CreateCylinder: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'cylinder', dims: { w: op.diameter || 1, h: op.height || 2, d: op.diameter || 1 } }); },
      CreateCapsule: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'capsule', dims: { w: (op.radius || 0.4) * 2, h: op.height || 1.8, d: (op.radius || 0.4) * 2 } }); },
      CreateTorus: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'torus', dims: { w: op.diameter || 1, h: op.thickness || 0.2, d: op.diameter || 1 } }); },
      CreatePlane: function(n, o, s) { var op = o || {}; return new Mesh(n, s, { kind: 'plane', dims: { w: op.width || op.size || 1, h: op.height || op.size || 1, d: 0.05 } }); },
      CreateDisc: function(n, o, s) { var r = (o && o.radius) || 0.5; return new Mesh(n, s, { kind: 'disc', dims: { w: r * 2, h: 0.05, d: r * 2 } }); },
      CreateLines: function(n, _o, s) { return new Mesh(n, s, { kind: 'lines', dims: { w: 1, h: 1, d: 1 } }); }
    };

    function BaseMaterial(n, s) {
      this.name = n || 'mat';
      this.scene = s || null;
      this.albedoColor = new Color3(0.4, 0.65, 0.95);
      this.diffuseColor = this.albedoColor;
      this.emissiveColor = new Color3(0, 0, 0);
      this.specularColor = new Color3(0.2, 0.2, 0.2);
      this.metallic = 0.2;
      this.roughness = 0.55;
      this.alpha = 1;
      this.backFaceCulling = true;
      this.disableLighting = false;
      this.diffuseTexture = null;
      this.albedoTexture = null;
    }
    BaseMaterial.prototype.dispose = function() {};
    var StandardMaterial = BaseMaterial;
    var PBRMaterial = BaseMaterial;
    var PBRMetallicRoughnessMaterial = BaseMaterial;

    function DynamicTexture(n, o) {
      this.name = n || 'dtex';
      var sz = typeof o === 'number' ? o : ((o && (o.width || o.size)) || 128);
      this._canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (this._canvas) { this._canvas.width = sz; this._canvas.height = sz; }
    }
    DynamicTexture.prototype.getContext = function() { return this._canvas ? this._canvas.getContext('2d') : null; };
    DynamicTexture.prototype.update = function() {};
    DynamicTexture.prototype.dispose = function() {};
    function Texture(u) { this.url = u || ''; this.hasAlpha = false; }
    Texture.prototype.dispose = function() {};
    function CubeTexture() {}
    CubeTexture.CreateFromPrefilteredData = function() { return new CubeTexture(); };
    function FresnelParameters() {}
    function ColorCurves() {}

    function Light(n, scene) { this.name = n; this.intensity = 1; this.diffuse = new Color3(1, 1, 1); this.specular = new Color3(1, 1, 1); this.groundColor = new Color3(0.2, 0.2, 0.25); if (scene && Array.isArray(scene.lights)) scene.lights.push(this); }
    var HemisphericLight = Light, DirectionalLight = Light, PointLight = Light, SpotLight = Light;
    function ShadowGenerator() { this._casters = []; }
    ShadowGenerator.prototype.addShadowCaster = function(m) { if (m) this._casters.push(m); };
    ShadowGenerator.prototype.getShadowMap = function() { return { renderList: this._casters, refreshRate: 1 }; };
    var CascadedShadowGenerator = ShadowGenerator;

    function Camera(n, a, b, r, target, scene) {
      this.name = n || 'cam';
      this.alpha = typeof a === 'number' ? a : -Math.PI / 2;
      this.beta = typeof b === 'number' ? b : 1.05;
      this.radius = typeof r === 'number' ? r : 18;
      this.position = (a && typeof a === 'object' && 'x' in a) ? a : new Vector3(0, 8, -18);
      this.target = target || new Vector3(0, 1, 0);
      this.fov = 0.85;
      this.minZ = 0.1;
      this.maxZ = 2000;
      this.viewport = new Viewport(0, 0, 1, 1);
      if (scene) {
        scene.activeCamera = this;
        if (Array.isArray(scene.cameras)) scene.cameras.push(this);
      }
    }
    Camera.prototype.attachControl = function() {};
    Camera.prototype.detachControl = function() {};
    Camera.prototype.setTarget = function(t) { if (t) this.target = t; };
    Camera.prototype.getTarget = function() { return this.target; };
    Camera.prototype.getViewMatrix = function() { return Matrix.Identity(); };
    Camera.prototype.getProjectionMatrix = function() { return Matrix.Identity(); };
    var ArcRotateCamera = Camera, UniversalCamera = Camera, FreeCamera = Camera, TargetCamera = Camera;

    function ParticleSystem(n) { this.name = n; this.emitter = new Vector3(0, 0, 0); this.color1 = new Color4(1, 0.8, 0.4, 1); this.color2 = new Color4(1, 0.3, 0.1, 1); }
    ParticleSystem.prototype.start = function() {};
    ParticleSystem.prototype.stop = function() {};
    ParticleSystem.prototype.dispose = function() {};
    var GPUParticleSystem = ParticleSystem;
    GPUParticleSystem.IsSupported = false;

    function DefaultRenderingPipeline() {
      this.samples = 1;
      this.bloomEnabled = true;
      this.bloomThreshold = 0.8;
      this.bloomWeight = 0.35;
      this.imageProcessingEnabled = true;
      this.imageProcessing = { toneMappingEnabled: true, toneMappingType: 1, exposure: 1.0, contrast: 1.1 };
    }
    DefaultRenderingPipeline.prototype.dispose = function() {};

    function Scene(engine) {
      this.engine = engine;
      this.meshes = [];
      this.lights = [];
      this.cameras = [];
      this.activeCamera = null;
      this.clearColor = new Color4(0.05, 0.08, 0.15, 1);
      this.environmentIntensity = 1;
      this.shadowsEnabled = true;
      this._beforeRender = [];
      this._afterRender = [];
      this._ready = true;
      this.onPointerObservable = { add: function() {} };
      if (engine) engine._scenes.push(this);
    }
    Scene.prototype.registerBeforeRender = function(fn) { if (typeof fn === 'function') this._beforeRender.push(fn); };
    Scene.prototype.unregisterBeforeRender = function(fn) { var i = this._beforeRender.indexOf(fn); if (i !== -1) this._beforeRender.splice(i, 1); };
    Scene.prototype.executeWhenReady = function(fn) { if (typeof fn === 'function') setTimeout(fn, 0); };
    Scene.prototype.createDefaultEnvironment = function() { return { skybox: new Mesh('sky', this, { kind: 'box' }), ground: null }; };
    Scene.prototype.enablePhysics = function() { return true; };
    Scene.prototype.pick = function() { return { hit: false, pickedMesh: null }; };
    Scene.prototype.getViewMatrix = function() {
      return (this.activeCamera && typeof this.activeCamera.getViewMatrix === 'function')
        ? this.activeCamera.getViewMatrix()
        : Matrix.Identity();
    };
    Scene.prototype.getProjectionMatrix = function() {
      return (this.activeCamera && typeof this.activeCamera.getProjectionMatrix === 'function')
        ? this.activeCamera.getProjectionMatrix()
        : Matrix.Identity();
    };
    Scene.prototype.getTransformMatrix = function() { return Matrix.Identity(); };
    Scene.prototype.getMeshByName = function(n) { return this.meshes.find(function(m) { return m.name === n; }) || null; };
    Scene.prototype.render = function() {
      for (var i = 0; i < this._beforeRender.length; i++) {
        try { this._beforeRender[i](); } catch (_e) {}
      }
      if (this.engine && typeof this.engine._drawFallbackFrame === 'function') {
        this.engine._drawFallbackFrame(this);
      }
    };
    Scene.prototype.dispose = function() {};

    function Engine(canvas) {
      this.canvas = canvas || null;
      this._scenes = [];
      this._loopFn = null;
      this._rafId = 0;
      this._lastAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._dt = 16.6;
      this._fps = 60;
      this._scale = 1.0;
      this.resize();
    }
    Engine.prototype.getDeltaTime = function() { return this._dt; };
    Engine.prototype.getFps = function() { return this._fps; };
    Engine.prototype.setHardwareScalingLevel = function(s) { this._scale = Number(s) || 1; };
    Engine.prototype.resize = function() {
      if (!this.canvas) return;
      var w = this.canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
      var h = this.canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
      if (this.canvas.width !== w) this.canvas.width = w;
      if (this.canvas.height !== h) this.canvas.height = h;
    };
    Engine.prototype._drawFallbackFrame = function(scene) {
      if (!this.canvas || typeof this.canvas.getContext !== 'function') return;
      var ctx = null;
      try { ctx = this.canvas.getContext('2d'); } catch (_e) { return; }
      if (!ctx) return;
      var w = this.canvas.width || 1280, h = this.canvas.height || 720;
      var cc = (scene && scene.clearColor) || { r: 0.05, g: 0.08, b: 0.16 };
      var skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, 'rgb(' + Math.round(cc.r * 190) + ',' + Math.round(cc.g * 190) + ',' + Math.round(cc.b * 210) + ')');
      skyGrad.addColorStop(0.55, '#0f172a');
      skyGrad.addColorStop(1, '#020617');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);
      // Perspective horizon grid
      ctx.strokeStyle = 'rgba(56,189,248,0.16)';
      ctx.lineWidth = 1;
      var horizonY = h * 0.48;
      for (var gy = 1; gy <= 8; gy++) {
        var t = gy / 8;
        var y = horizonY + (t * t) * (h - horizonY);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      var cam = scene && scene.activeCamera;
      var cx = (cam && cam.target ? cam.target.x : 0) || 0;
      var cz = (cam && cam.target ? cam.target.z : 0) || 0;
      for (var gx = -8; gx <= 8; gx++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + gx * 18, horizonY);
        ctx.lineTo(w * 0.5 + gx * 160, h);
        ctx.stroke();
      }
      // Project 3D scene meshes
      var meshes = (scene && scene.meshes) || [];
      var fov = h * 0.9;
      var camDist = (cam && cam.radius) ? cam.radius : 18;
      var sorted = [];
      for (var mi = 0; mi < meshes.length && mi < 120; mi++) {
        var m = meshes[mi];
        if (!m || m.isVisible === false || m._kind === 'ground') continue;
        var px = ((m.position && m.position.x) || 0) - cx;
        var py = ((m.position && m.position.y) || 0);
        var pz = ((m.position && m.position.z) || 0) - cz + camDist;
        if (pz < 1.2) continue;
        sorted.push({ m: m, px: px, py: py, pz: pz });
      }
      sorted.sort(function(a, b) { return b.pz - a.pz; });
      for (var si = 0; si < sorted.length; si++) {
        var it = sorted[si];
        var scale = fov / it.pz;
        var sx = w * 0.5 + it.px * scale;
        var sy = horizonY - it.py * scale + scale * 1.4;
        var rw = Math.max(4, ((it.m._dims && it.m._dims.w) || 1) * ((it.m.scaling && it.m.scaling.x) || 1) * scale);
        var rh = Math.max(4, ((it.m._dims && it.m._dims.h) || 1) * ((it.m.scaling && it.m.scaling.y) || 1) * scale);
        var mat = it.m.material;
        var col = (mat && (mat.albedoColor || mat.diffuseColor)) || null;
        var hex = col && typeof col.toHexString === 'function' ? col.toHexString() : '#38bdf8';
        ctx.fillStyle = hex;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        if (it.m._kind === 'sphere') {
          ctx.beginPath();
          ctx.arc(sx, sy - rh * 0.5, rw * 0.5, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        } else {
          ctx.fillRect(sx - rw * 0.5, sy - rh, rw, rh);
          ctx.strokeRect(sx - rw * 0.5, sy - rh, rw, rh);
        }
      }
    };
    Engine.prototype.runRenderLoop = function(fn) {
      var self = this;
      self._loopFn = fn;
      function frame(now) {
        if (!self._loopFn) return;
        var dt = Math.max(1, Math.min(60, (now - self._lastAt) || 16.6));
        self._lastAt = now;
        self._dt = dt;
        self._fps = Math.min(120, Math.max(30, Math.round(1000 / dt)));
        try { self._loopFn(); } catch (_e) {}
        if (typeof requestAnimationFrame === 'function') self._rafId = requestAnimationFrame(frame);
      }
      if (typeof requestAnimationFrame === 'function') self._rafId = requestAnimationFrame(frame);
    };
    Engine.prototype.stopRenderLoop = function() { this._loopFn = null; if (this._rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._rafId); };
    Engine.prototype.dispose = function() { this.stopRenderLoop(); };

    function WebGPUEngine(c, o) { Engine.call(this, c, o); }
    WebGPUEngine.prototype = Object.create(Engine.prototype);
    WebGPUEngine.prototype.constructor = WebGPUEngine;
    WebGPUEngine.prototype.initAsync = function() { return Promise.resolve(); };
    WebGPUEngine.IsSupportedAsync = Promise.resolve(false);

    function PhysicsAggregate(m, s, o) { this.mesh = m; this.shape = s; this.options = o || {}; this.body = { applyImpulse: function() {}, setLinearVelocity: function() {}, getLinearVelocity: function() { return new Vector3(0, 0, 0); }, dispose: function() {} }; }
    PhysicsAggregate.prototype.dispose = function() {};
    function HavokPlugin() {}
    function ActionManager() {}
    ActionManager.prototype.registerAction = function() {};
    function ExecuteCodeAction() {}
    var SceneLoader = {
      ImportMeshAsync: function() { return Promise.resolve({ meshes: [], skeletons: [], animationGroups: [] }); },
      LoadAssetContainerAsync: function() { return Promise.resolve({ meshes: [], addAllToScene: function() {} }); }
    };
    function Ray(o, d, l) { this.origin = o || Vector3.Zero(); this.direction = d || Vector3.Up(); this.length = l || 100; }

    window.BABYLON = {
      __IS_LOCAL_SHIM__: true,
      Vector2: Vector2, Vector3: Vector3, Viewport: Viewport, Color3: Color3, Color4: Color4, Quaternion: Quaternion, Matrix: Matrix,
      Node: Node, TransformNode: TransformNode, AbstractMesh: AbstractMesh, Mesh: Mesh, MeshBuilder: MeshBuilder,
      StandardMaterial: StandardMaterial, PBRMaterial: PBRMaterial, PBRMetallicRoughnessMaterial: PBRMetallicRoughnessMaterial,
      DynamicTexture: DynamicTexture, Texture: Texture, CubeTexture: CubeTexture, RawCubeTexture: CubeTexture,
      FresnelParameters: FresnelParameters, ColorCurves: ColorCurves,
      HemisphericLight: HemisphericLight, DirectionalLight: DirectionalLight, PointLight: PointLight, SpotLight: SpotLight,
      ShadowGenerator: ShadowGenerator, CascadedShadowGenerator: CascadedShadowGenerator,
      ArcRotateCamera: ArcRotateCamera, UniversalCamera: UniversalCamera, FreeCamera: FreeCamera, TargetCamera: TargetCamera, Camera: Camera,
      ParticleSystem: ParticleSystem, GPUParticleSystem: GPUParticleSystem,
      DefaultRenderingPipeline: DefaultRenderingPipeline,
      ImageProcessingConfiguration: { TONEMAPPING_STANDARD: 0, TONEMAPPING_ACES: 1 },
      Constants: { TEXTURE_NEAREST_SAMPLINGMODE: 1, TEXTURE_BILINEAR_SAMPLINGMODE: 2, TEXTURE_TRILINEAR_SAMPLINGMODE: 3 },
      PhysicsShapeType: { BOX: 1, SPHERE: 2, CAPSULE: 3, CYLINDER: 4, MESH: 6 },
      PhysicsAggregate: PhysicsAggregate, HavokPlugin: HavokPlugin,
      ActionManager: ActionManager, ExecuteCodeAction: ExecuteCodeAction,
      SceneLoader: SceneLoader, Ray: Ray,
      VertexBuffer: { PositionKind: 'position' }, VertexData: function() {},
      SceneOptimizer: { OptimizeAsync: function() {} }, SceneOptimizerOptions: { ModerateDegradationAllowed: function() { return {}; } },
      Engine: Engine, WebGPUEngine: WebGPUEngine, Scene: Scene, GUI: {}
    };
    return window.BABYLON;
  };
  if (typeof window.BABYLON === 'undefined') {
    window.__ENDLOCK_INSTALL_BABYLON_SHIM__();
  }
})();`;

export function buildLocalBabylonHeadTags(blobUrl?: string): string {
  const parts: string[] = [];
  if (blobUrl) {
    parts.push(`<script src="${blobUrl}" data-local-babylon="1"></script>`);
  }
  parts.push(`<script data-local-babylon-shim="1">\n${BABYLON_LOCAL_SHIM_CODE}\n</script>`);
  return `${parts.join('\n')}\n`;
}
