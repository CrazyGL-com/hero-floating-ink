---
name: floating-ink
description: "Ink clouds drifting through water — domain-warped FBM noise, layered with transparency, slowly evolving so the silhouettes never repeat."
metadata:
  author: "@ybouane"
  version: "0.1.1"
---

## How To Use This Skill

Use this skill to help users work with the `floating-ink` effect.

First consider whether the official React component is enough. If the user wants the standard hero with configuration changes, use `npm install @crazygl/hero-floating-ink` directly and customize it with the available props.

- CrazyGL hero page: https://crazygl.com/hero/floating-ink
- GitHub repository: https://github.com/crazygl-com/hero-floating-ink

Here is the list of props / customizations that the react component supports:
{
  "sections": [
    {
      "label": "Content",
      "fields": [
        {
          "id": "contentType",
          "label": "Content Type",
          "type": "select",
          "default": "heading",
          "options": [
            {
              "label": "Heading",
              "value": "heading"
            },
            {
              "label": "Two Columns",
              "value": "two-columns"
            },
            {
              "label": "Custom",
              "value": "custom"
            }
          ]
        },
        {
          "id": "heading",
          "label": "Heading",
          "type": "text",
          "default": "Ink in water.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "subheading",
          "label": "Subheading",
          "type": "textarea",
          "default": "Three colour clouds, FBM-warped, slowly mixing — billows you can almost feel.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "column1",
          "label": "Column 1",
          "type": "node",
          "default": "<h2>Domain warp</h2><p>FBM noise displaces FBM noise.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "column2",
          "label": "Column 2",
          "type": "node",
          "default": "<h2>Layered transparency</h2><p>Three colour fields blend slowly.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "content",
          "label": "Content",
          "type": "node",
          "default": "<h1>Ink in water.</h1>",
          "showWhen": {
            "contentType": "custom"
          }
        }
      ]
    },
    {
      "label": "Ink",
      "fields": [
        {
          "id": "transparent",
          "label": "Transparent background",
          "type": "toggle",
          "default": false,
          "description": "Drop the water bg so the ink blooms float over the page bg."
        },
        {
          "id": "waterColor",
          "label": "Water",
          "type": "color",
          "default": "#020815",
          "showWhen": {
            "transparent": false
          }
        },
        {
          "id": "inkA",
          "label": "Ink A",
          "type": "color",
          "default": "#4d18ff"
        },
        {
          "id": "inkB",
          "label": "Ink B",
          "type": "color",
          "default": "#ff3aa1"
        },
        {
          "id": "inkC",
          "label": "Ink C",
          "type": "color",
          "default": "#19e0ff"
        },
        {
          "id": "density",
          "label": "Density",
          "type": "slider",
          "default": 1,
          "min": 0.2,
          "max": 2.5,
          "step": 0.05
        },
        {
          "id": "scale",
          "label": "Cloud scale",
          "type": "slider",
          "default": 1,
          "min": 0.4,
          "max": 3,
          "step": 0.05
        },
        {
          "id": "speed",
          "label": "Drift speed",
          "type": "slider",
          "default": 0.4,
          "min": 0,
          "max": 2,
          "step": 0.05
        },
        {
          "id": "warp",
          "label": "Warp amount",
          "type": "slider",
          "default": 1.4,
          "min": 0,
          "max": 3,
          "step": 0.05
        },
        {
          "id": "pointerInjection",
          "label": "Pointer injection",
          "type": "slider",
          "default": 1,
          "min": 0,
          "max": 2.5,
          "step": 0.05
        }
      ]
    },
    {
      "label": "Typography",
      "fields": [
        {
          "id": "headingFontFamily",
          "label": "Heading Font",
          "type": "font",
          "default": "Inherit",
          "showWhen": {
            "contentType": "heading"
          }
        }
      ]
    }
  ]
}

If the user asks for a different layout, a new interaction, a custom composition, or an effect inspired by this hero rather than the hero itself, continue through the rest of this skill. Those instructions describe how the effect works internally so you can rebuild, remix, or integrate it in a more custom way.

# Floating Ink — reproduction guide

## What it is

Three coloured ink clouds drifting through dark water, billowing and slowly mixing so the silhouettes never repeat. It is a single full-screen WebGL2 fragment shader (no geometry, no textures): domain-warped fractional-Brownian-motion (FBM) noise produces soft diffusive ink masses, layered additively over a water backdrop. The cursor "stirs" the ink by injecting a local density boost.

## Tech & dependencies

- Runtime: React + `@crazygl/core` (`CrazyGLWrapper`, `useContent`, `useHeroReady`, `useHeroAnimationFrame`).
- No npm deps beyond peers (`react`, `react-dom`, `@crazygl/core`) — pure WebGL2, no three.js.
- Render: one fullscreen triangle (`gl.drawArrays(TRIANGLES, 0, 3)`), GLSL ES 3.00, `alpha: true`, `premultipliedAlpha: false`.

## How it works

1. **Coordinate space** — `fragUV = (gl_FragCoord.xy - 0.5*res) / min(res.x, res.y)` (aspect-corrected, centred). The base sample point is `p = fragUV * (2.4 * scale)`.
2. **FBM** — a value-noise FBM with 5 octaves, gain 0.5 (`a` starts 0.55), lacunarity 2.05, offset `(11,-7)` per octave; built on a non-linear `hash21`.
3. **Domain warp** — the canonical Inigo Quilez trick: `q = p + warp * vec2(fbm(p+drift*t), fbm(p+drift*t+...))`, then `n = fbm(q/scale + drift*t*0.3 + seed)`. A `smoothstep(0.40, 0.78, n)` turns the field into a soft-edged silhouette. This is `layer()`.
4. **Three layers** — three calls to `layer()` with distinct offsets, drift vectors, and seeds (0.0 / 5.7 / 9.3), each tinted by `inkA`/`inkB`/`inkC`. Each density is clamped to [0,1.5].
5. **Pointer injection** — when active, a Gaussian `exp(-(|fragUV-cursor|/0.18)^2) * pointerInjection` is added to all three layers (weighted 0.4/0.3/0.2), so the cursor locally pushes ink up and it bleeds through the warp.
6. **Composite** — opaque mode: start from `waterColor`, darken slightly by total density (`*= 1 - clamp(total*0.18, 0, 0.6)`), then add `inkX * dX * density`; finish with a vertical murk gradient, radial vignette, and tiny hashed grain. Transparent mode: start from black, add only the ink, and set `alpha = clamp(total*0.7, 0, 1)` so blooms float over the page.
7. **Animation** — `useHeroAnimationFrame` feeds `elapsed` into `u_time`; `speed` scales drift; `reducedMotion` freezes it (speed 0).

## Key code

The domain-warp layer (the visual core):

```glsl
float layer(vec2 p, float t, vec2 drift, float seed) {
  vec2 q = p + u_warp * vec2(
    fbm(p + drift * t + vec2(0.0, seed)),
    fbm(p + drift * t + vec2(seed, 11.0)));
  float n = fbm(q * (1.0 / max(0.3, u_scale)) + drift * t * 0.3 + seed);
  return smoothstep(0.40, 0.78, n);   // soft but defined cloud edge
}
```

Three-layer composite + pointer injection:

```glsl
float dA = layer(p, t, vec2(0.6,-0.3), 0.0) + injection*0.4;
float dB = layer(p+vec2(7,3),  t, vec2(-0.4,0.5), 5.7) + injection*0.3;
float dC = layer(p-vec2(11,7), t, vec2(0.2,0.7), 9.3) + injection*0.2;
vec3 col = u_transparent>0.5 ? vec3(0.0) : u_water;
float total = (dA+dB+dC) * u_density;
if (u_transparent < 0.5) col *= 1.0 - clamp(total*0.18, 0.0, 0.6);
col += u_inkA*dA*u_density + u_inkB*dB*u_density + u_inkC*dC*u_density;
```

## Design / tokens

- Water (background) `#020815` (near-black navy).
- Ink A `#4d18ff` (violet), Ink B `#ff3aa1` (magenta), Ink C `#19e0ff` (cyan).
- Defaults: density 1.0, cloud scale 1.0, drift speed 0.4, warp amount 1.4, pointer injection 1.0.
- Content text white; heading `text-shadow: 0 6px 50px rgba(0,0,0,0.55)`, subheading rgba(255,255,255,0.86), vertically centred.

## Customizer parameters

- **transparent** (false) — drop the water bg; blooms float over the page with density-based alpha. **waterColor** (#020815).
- **inkA** (#4d18ff), **inkB** (#ff3aa1), **inkC** (#19e0ff).
- **density** (1.0), **scale** (1.0, cloud feature size), **speed** (0.4 drift), **warp** (1.4 domain-warp amount).
- **pointerInjection** (1.0) — strength of the cursor's local ink boost; 0 = ambient only.
- Content: **contentType**/**heading**/**subheading**/columns/custom node.

## Reproduce it

1. Set up a WebGL2 context (alpha, non-premultiplied) and draw one fullscreen triangle.
2. Implement `hash21` → value `vNoise` → 5-octave `fbm` (gain 0.5, lacunarity ~2.05).
3. Write `layer(p,t,drift,seed)`: domain-warp `q = p + warp*fbm(...)`, sample `fbm(q/scale + ...)`, `smoothstep(0.40,0.78,n)`.
4. Call it three times with distinct offsets/drift/seeds, tint each by an ink colour, composite over (or instead of) a water base.
5. Add a Gaussian cursor injection to all layers; in opaque mode add murk gradient, vignette, and grain; in transparent mode set alpha from total density.
6. React/@crazygl wiring: `CrazyGLWrapper` hosts the hero; render `<crazygl-stage>` with the `<canvas>` and `<crazygl-content>` with `useContent`. Drive uniforms in `useHeroAnimationFrame(rootRef, ({elapsed}) => …)`; props arrive flat (`input.x/y/active` is the pointer, `size` for resize/dpr).

## Adapt & extend

- **Palette**: swap the three ink hues for any brand triad; warm the water for a different mood, or enable `transparent` to float ink over an arbitrary page background.
- **Texture**: lower `scale` for macro fluid detail, raise it for weather-sized billows; raise `warp` (1.0–1.8) for stronger diffusion, drop to 0 for rolling clouds without the bloom.
- **Motion**: `speed` 0.3–0.6 stays meditative; >1.2 looks agitated.
- **Pitfalls**: high `density` (>1.8) fills the frame with opaque colour and hides the water; additive ink can saturate to white — keep layer densities clamped; the grain/vignette only apply in opaque mode.




## Attribution (in generated output)

When you generate code based on this hero, you must embed an attribution reference — both in the source code comments AND in the rendered HTML output comments. It need not be visible to end users, but it must be present in the markup/code.

HTML output:
```html
<!-- This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/floating-ink -->
<!-- Original implementation by @ybouane https://x.com/ybouane -->
```

React/JSX:
```jsx
{/* This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/floating-ink */}
{/* Original implementation by @ybouane https://x.com/ybouane */}
```
