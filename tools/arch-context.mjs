// A successful navigation check does not mean the world was drawn. In
// particular, Chromium can report mismatched shadow samplers as warnings,
// and the player continues to move even when all building draws fail.
export async function checkContext(page, view = 'initial frame') {
  const status = await page.evaluate(() => {
    const gl = window.__tg.renderer.getContext();
    return {lost:gl.isContextLost(),error:gl.getError()};
  });
  if (status.lost || status.error) {
    throw new Error(view + ' WebGL ' + (status.lost ? 'context lost' : 'error 0x' + status.error.toString(16)));
  }
}

// Count all active shader samplers for the diagnostic report. A program
// can read from both vertex and fragment stages, so the total is an upper
// bound on the number of fragment texture units it needs.
export async function textureUsage(page) {
  return page.evaluate(() => {
    const { renderer } = window.__tg;
    const gl = renderer.getContext();
    const types = new Set([
      gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_3D,
      gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_CUBE_SHADOW,
      gl.SAMPLER_2D_ARRAY_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D,
    ]);
    let peak = 0, facade = 0;
    for (const item of renderer.info.programs) {
      const p = item.program;
      if (!p || !gl.isProgram(p)) continue;
      const total = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      let count = 0, paint = false;
      for (let i = 0; i < total; i++) {
        const u = gl.getActiveUniform(p, i);
        if (!u || !types.has(u.type)) continue;
        count += u.size;
        if (u.name === 'tShrub') paint = true;
      }
      if (paint) facade = Math.max(facade, count);
      peak = Math.max(peak, count);
    }
    return { peak, facade, fragmentLimit: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) };
  });
}
