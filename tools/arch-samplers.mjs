// A desktop can hide shaders that require >16 active textures in one
// stage on a phone. Counting a linked program's uniforms once also hides
// whether a texture is active in the vertex stage, fragment stage or both.
// Relink copies with fragment sampler names prefixed, then ask the driver
// which uniforms survived dead-code removal in each stage.
import { start } from './browser.mjs';
import { checkContext } from './arch-context.mjs';

const quality = process.env.QUALITY || 'low';
const limit = Number(process.env.STAGE_TEXTURES || 16);
const query = 'step&nopad&dpr=1&paint=0&quality=' + quality + '&hour=' + (process.env.HOUR || '22.1');
const { browser, page, errors } = await start({width:768, height:438, query});
try {
  await checkContext(page);
  const results = await page.evaluate(limit => {
    const {renderer} = window.__tg;
    const gl = renderer.getContext();
    const samplerTypes = new Set([
      gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY,
      gl.SAMPLER_2D_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW,
      gl.INT_SAMPLER_2D, gl.INT_SAMPLER_3D, gl.INT_SAMPLER_CUBE, gl.INT_SAMPLER_2D_ARRAY,
      gl.UNSIGNED_INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_3D, gl.UNSIGNED_INT_SAMPLER_CUBE,
      gl.UNSIGNED_INT_SAMPLER_2D_ARRAY,
    ]);
    const samplers = program => {
      const list = [];
      const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < total; i++) {
        const u = gl.getActiveUniform(program, i);
        if (samplerTypes.has(u.type)) list.push({name:u.name.replace(/\[0\]$/, ''), size:u.size});
      }
      return list;
    };
    const count = list => list.reduce((n, s) => n + s.size, 0);
    const results = [];
    for (const {program} of renderer.info.programs) {
      if (!program || !gl.isProgram(program)) continue;
      const uniforms = samplers(program);
      // The combined count already proves small programs fit both stages.
      if (count(uniforms) < Math.min(14, limit)) continue;
      const trial = gl.createProgram();
      try {
        for (const shader of gl.getAttachedShaders(program)) {
          const stage = gl.getShaderParameter(shader, gl.SHADER_TYPE);
          let source = gl.getShaderSource(shader);
          if (stage === gl.FRAGMENT_SHADER) {
            for (const {name} of uniforms) {
              if (!/^[A-Za-z_]\w*$/.test(name)) throw Error('Unsupported sampler name ' + name);
              source = source.replace(new RegExp('\\b' + name + '\\b', 'g'), 'archFrag_' + name);
            }
          }
          const copy = gl.createShader(stage);
          gl.shaderSource(copy, source);
          gl.compileShader(copy);
          gl.attachShader(trial, copy);
          gl.deleteShader(copy);
        }
        gl.linkProgram(trial);
        if (!gl.getProgramParameter(trial, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(trial));
        const all = samplers(trial);
        const f = all.filter(u => u.name.startsWith('archFrag_'));
        const v = all.filter(u => !u.name.startsWith('archFrag_'));
        results.push({
          combined:count(uniforms), vertex:count(v), fragment:count(f),
          vertexNames:v.map(u => u.name), fragmentNames:f.map(u => u.name.substring(9)),
        });
      } finally {
        gl.deleteProgram(trial);
      }
    }
    return results;
  }, limit);
  console.log(JSON.stringify({quality, limit, checked:results}, null, 2));
  await checkContext(page, 'sampler audit');
  if (errors.length || results.some(r => Math.max(r.vertex, r.fragment) > limit))
    throw Error('Shader sampler budget or renderer error');
} finally {
  await browser.close();
}
