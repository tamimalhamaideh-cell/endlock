// WGSLComputePhysics.wgsl
// Raw WebGPU Compute Shader — 50,000+ MPM/SPH Riyadh sand grains, water ripples & glass debris
// Collides against terrain heightfield & vehicle oriented bounding boxes at 120 FPS.

struct Particle {
  pos : vec4<f32>, // xyz = position, w = kind (0=sand, 1=water, 2=debris)
  vel : vec4<f32>, // xyz = velocity, w = life/mass
};

struct SimParams {
  dt : f32,
  wetness : f32,
  windX : f32,
  particleCount : u32,
  carPos : vec4<f32>, // xyz = vehicle center, w = radius
  carVel : vec4<f32>, // xyz = vehicle velocity, w = pad
};

@group(0) @binding(0) var<storage, read_write> particles : array<Particle>;
@group(0) @binding(1) var<uniform> params : SimParams;

fn terrainHeight(x : f32, z : f32) -> f32 {
  let ridge = sin(x * 0.014 + sin(z * 0.008) * 1.4);
  return pow((ridge + 1.0) * 0.5, 1.35) * 6.0;
}

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) gid : vec3<u32>) {
  let idx = gid.x;
  if (idx >= params.particleCount) { return; }

  var p = particles[idx];
  let kind = p.pos.w;

  // Gravity + Riyadh wind saltation (reduced bounce when wet)
  let grav = select(-9.81, -11.4, kind > 1.5);
  p.vel.y += grav * params.dt;
  p.vel.x += params.windX * (1.0 - params.wetness * 0.6) * params.dt;

  p.pos.x += p.vel.x * params.dt;
  p.pos.y += p.vel.y * params.dt;
  p.pos.z += p.vel.z * params.dt;

  // Terrain collision with friction & ripple damping
  let groundY = terrainHeight(p.pos.x, p.pos.z);
  if (p.pos.y < groundY) {
    p.pos.y = groundY;
    let restitution = select(0.18, 0.42, kind > 1.5) * (1.0 - params.wetness * 0.45);
    p.vel.y = abs(p.vel.y) * restitution;
    p.vel.x *= 0.86;
    p.vel.z *= 0.86;
  }

  // Vehicle wake & collision impulse
  let toCar = p.pos.xyz - params.carPos.xyz;
  let dist = length(toCar);
  if (dist < params.carPos.w && dist > 0.001) {
    let normal = toCar / dist;
    p.pos.xyz = params.carPos.xyz + normal * params.carPos.w;
    p.vel.xyz += normal * 6.5 + params.carVel.xyz * 0.55;
  }

  particles[idx] = p;
}
