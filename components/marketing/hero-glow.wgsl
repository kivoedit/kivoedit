struct Params { time: f32, texel: vec2f }
@group(0) @binding(0) var<uniform> params: Params;
@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let aspect = params.texel.y / max(params.texel.x, 0.0001);
  var p = vec2f((uv.x - 0.5) * aspect, uv.y - 0.08);
  let drift = 0.03 * sin(params.time * 0.18);
  p.x += drift;
  let d = length(p * vec2f(1.15, 1.9));
  let glow = exp(-d * d * 3.2) * 0.16;
  let base = vec3f(0.969, 0.976, 0.988);
  let blue = vec3f(0.204, 0.380, 0.820);
  return vec4f(mix(base, blue, glow), 1.0);
}
