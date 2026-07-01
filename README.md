<sub>*Hero made by [@ybouane](https://x.com/ybouane).*</sub>
<p align="center">
  <img src="https://crazygl.com/heroes/hero-floating-ink/banner-full.png" alt="Floating Ink" width="640">
</p>

# @crazygl/hero-floating-ink

Ink clouds drifting through water — domain-warped FBM noise, layered with transparency, slowly evolving so the silhouettes never repeat.

## Demo
[Floating Ink](https://crazygl.com/hero/floating-ink)

## Install

```bash
npm install @crazygl/hero-floating-ink
```

## Usage

```tsx
import FloatingInk from '@crazygl/hero-floating-ink';

export default function Page() {
  return (
    <FloatingInk
      heading="Ink in water."
      inkA="#4d18ff"
      inkB="#ff3aa1"
      inkC="#19e0ff"
      warp={1.4}
      speed={0.4}
    />
  );
}
```

## Customise

- **Content** — `contentType`, `heading`, `subheading`, columns / custom node.
- **Ink** — `transparent` background toggle, `waterColor`, three ink colours `inkA`/`inkB`/`inkC`.
- **Field** — `density`, `scale` (cloud feature size), `speed` (drift), `warp` (domain-warp amount).
- **Interaction** — `pointerInjection` (strength of the cursor's local ink boost).

## Best for

- Beauty, fragrance, and cosmetics brands.
- Artists and creative / design portfolios.
- Music and audio products.
- Abstract editorial covers and premium landing pages.



This hero is part of [CrazyGL](https://crazygl.com), a collection of production-ready WebGL, canvas, 3D, and typography effects. Every CrazyGL hero ships with an agent-ready `SKILL.md` file that helps developers and coding agents adapt the effect into custom landing pages and interactive experiences.
