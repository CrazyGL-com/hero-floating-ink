import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import CrazyGLWrapper, { useContent, useHeroAnimationFrame, useHeroReady } from '@crazygl/core';
import metadata from './metadata.json';
import './style.css';
/* ─────────────────────────────────────────────────────────────────────────
   Floating Ink — domain-warped FBM ink dispersion.

   Physics statement
     Real ink-in-water diffusion is governed by Navier-Stokes + advection
     of a passive scalar dye. For an ambient, slow drift the visual is
     captured cheaply by domain-warped FBM: each fragment computes a
     warped position q = p + α·fbm(p), then samples additional FBM at q
     to produce billowy silhouettes. Three independent ink colours each
     get their own warp + drift seed, layered with screen-blend additive
     transparency.

   Algorithm
     - 3 layers, each: q_k = p + warp · fbm(p + drift_k · t)
       density_k = smoothstep(...) of fbm(q_k * scale + drift_k · t)
     - composite over water colour (multiply darken + add ink_k * density_k).
     - Pointer "injects" by adding a Gaussian density boost near cursor
       which bleeds into the warp.

   Reference
     - Inigo Quilez "domain warping" (iquilezles.org).
     - Skill catalog: multi-step non-linear hash for FBM.

   Coordinate spaces
     fragUV — aspect-corrected centred [-aspect/2..aspect/2] × [-0.5..0.5]
   ───────────────────────────────────────────────────────────────────────── */
const VERT = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec2  u_input;
uniform float u_inputActive;

uniform vec3  u_water;
uniform vec3  u_inkA;
uniform vec3  u_inkB;
uniform vec3  u_inkC;
uniform float u_density;
uniform float u_scale;
uniform float u_speed;
uniform float u_warp;
uniform float u_pointerInjection;
uniform float u_transparent;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}
float vNoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash21(i), hash21(i + vec2(1, 0)), u.x),
		mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x),
		u.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.55;
	for (int i = 0; i < 5; i++) { v += a * vNoise(p); p = p * 2.05 + vec2(11.0, -7.0); a *= 0.5; }
	return v;
}

float layer(vec2 p, float t, vec2 drift, float seed) {
	// Domain warp: q = p + α·fbm(p), the canonical iq trick.
	vec2 q = p + u_warp * vec2(
		fbm(p + drift * t + vec2(0.0, seed)),
		fbm(p + drift * t + vec2(seed, 11.0))
	);
	float n = fbm(q * (1.0 / max(0.3, u_scale)) + drift * t * 0.3 + seed);
	// Smoothstep to a sigmoid silhouette so clouds have soft but defined edges.
	return smoothstep(0.40, 0.78, n);
}

void main() {
	vec2 res = u_resolution;
	vec2 fragUV = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
	float t = u_time * u_speed;

	vec2 p = fragUV * (2.4 * u_scale);

	// Pointer injection — a Gaussian density boost centred on the cursor
	// that locally pushes ALL three layers up. Subtle but lets the cursor
	// "stir" the ink.
	float aspect = res.x / res.y;
	vec2 cursor = vec2((u_input.x - 0.5) * aspect, (u_input.y - 0.5));
	float injection = 0.0;
	if (u_inputActive > 0.5) {
		injection = exp(-pow(length(fragUV - cursor) / 0.18, 2.0)) * u_pointerInjection;
	}

	float dA = layer(p, t, vec2( 0.6, -0.3), 0.0)  + injection * 0.4;
	float dB = layer(p + vec2(7.0, 3.0),  t, vec2(-0.4,  0.5), 5.7)  + injection * 0.3;
	float dC = layer(p - vec2(11.0, 7.0), t, vec2( 0.2,  0.7), 9.3)  + injection * 0.2;
	dA = clamp(dA, 0.0, 1.5);
	dB = clamp(dB, 0.0, 1.5);
	dC = clamp(dC, 0.0, 1.5);

	// Composite: water base, then add inks. Use a slight darken first so
	// dense ink reads like dark coloured ink, not just bright additive.
	// In transparent mode we drop the water base entirely — only the ink
	// blooms remain, and the page bg stands in for "what the ink is in."
	vec3 col = (u_transparent > 0.5) ? vec3(0.0) : u_water;
	float total = (dA + dB + dC) * u_density;
	if (u_transparent < 0.5) {
		col *= 1.0 - clamp(total * 0.18, 0.0, 0.6);
	}
	col += u_inkA * dA * u_density;
	col += u_inkB * dB * u_density;
	col += u_inkC * dC * u_density;

	// Subtle vertical "drift" gradient — top of frame slightly clearer
	// (where fresh water is), bottom slightly murkier (settled ink).
	// Only meaningful with the water bg present.
	if (u_transparent < 0.5) {
		float murk = smoothstep(-0.4, 0.4, fragUV.y) * 0.06;
		col += u_water * murk;

		// Vignette + grain — also tied to having an opaque bg.
		float r = length(fragUV);
		col *= 1.0 - smoothstep(0.6, 1.4, r) * 0.5;
		uvec2 g = uvec2(gl_FragCoord.xy) ^ uvec2(uint(u_time * 71.41));
		g = g * 1664525u + 1013904223u; g ^= (g >> 16u);
		col += (float(g.x & 0xFFu) / 255.0 - 0.5) * 0.012;
	}

	// Transparent alpha = ink density (the "amount of ink at this pixel").
	float alpha = 1.0;
	if (u_transparent > 0.5) {
		alpha = clamp(total * 0.7, 0.0, 1.0);
	}

	outColor = vec4(clamp(col, 0.0, 1.0), alpha);
}`;
function parseHex(hex) {
    const h = hex.replace('#', '');
    const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(f, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function compile(gl, t, s) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[floating-ink]', gl.getShaderInfoLog(sh));
        throw new Error('compile');
    }
    return sh;
}
function FloatingInkHero(props) {
    const { size, input, reducedMotion, waterColor = '#020815', inkA = '#4d18ff', inkB = '#ff3aa1', inkC = '#19e0ff', density = 1, scale = 1, speed = 0.4, warp = 1.4, pointerInjection = 1, transparent = false, } = props;
    const content = useContent(props);
    useHeroReady(props);
    const canvasRef = React.useRef(null);
    const glRef = React.useRef(null);
    const programRef = React.useRef(null);
    const uRef = React.useRef({});
    React.useEffect(() => {
        const c = canvasRef.current;
        if (!c)
            return;
        const gl = c.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false });
        if (!gl)
            return;
        glRef.current = gl;
        try {
            const p = gl.createProgram();
            gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
            gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS))
                throw new Error('link');
            programRef.current = p;
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(p, 'a_position');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            for (const n of ['u_resolution', 'u_time', 'u_input', 'u_inputActive', 'u_water', 'u_inkA', 'u_inkB', 'u_inkC', 'u_density', 'u_scale', 'u_speed', 'u_warp', 'u_pointerInjection', 'u_transparent']) {
                uRef.current[n] = gl.getUniformLocation(p, n);
            }
            gl.useProgram(p);
        }
        catch { }
    }, []);
    React.useEffect(() => {
        const c = canvasRef.current, gl = glRef.current;
        if (!c || !gl)
            return;
        const dpr = Math.min(size.dpr, 2);
        const w = Math.max(1, Math.floor(size.width * dpr)), h = Math.max(1, Math.floor(size.height * dpr));
        if (c.width !== w)
            c.width = w;
        if (c.height !== h)
            c.height = h;
        gl.viewport(0, 0, w, h);
    }, [size.width, size.height, size.dpr]);
    const eff = reducedMotion ? 0 : speed;
    useHeroAnimationFrame(props.rootRef, ({ elapsed }) => {
        const gl = glRef.current, p = programRef.current, c = canvasRef.current;
        if (!gl || !p || !c)
            return;
        const u = uRef.current;
        const [wR, wG, wB] = parseHex(waterColor);
        const [aR, aG, aB] = parseHex(inkA);
        const [bR, bG, bB] = parseHex(inkB);
        const [cR, cG, cB] = parseHex(inkC);
        gl.uniform2f(u.u_resolution, c.width, c.height);
        gl.uniform1f(u.u_time, elapsed);
        gl.uniform2f(u.u_input, input.x, 1 - input.y);
        gl.uniform1f(u.u_inputActive, input.active ? 1 : 0);
        gl.uniform3f(u.u_water, wR, wG, wB);
        gl.uniform3f(u.u_inkA, aR, aG, aB);
        gl.uniform3f(u.u_inkB, bR, bG, bB);
        gl.uniform3f(u.u_inkC, cR, cG, cB);
        gl.uniform1f(u.u_density, density);
        gl.uniform1f(u.u_scale, scale);
        gl.uniform1f(u.u_speed, eff);
        gl.uniform1f(u.u_warp, warp);
        gl.uniform1f(u.u_pointerInjection, pointerInjection);
        gl.uniform1f(u.u_transparent, transparent ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return (_jsxs(_Fragment, { children: [_jsx("crazygl-stage", { style: { background: transparent ? 'transparent' : waterColor }, children: _jsx("canvas", { ref: canvasRef, className: "crazygl-ink-canvas", "aria-hidden": "true" }) }), _jsx("crazygl-content", { children: content.node })] }));
}
export default function FloatingInk(props) {
    return _jsx(CrazyGLWrapper, { hero: FloatingInkHero, metadata: metadata, ...props });
}
export { metadata };
