import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { PortfolioPage, Wave3DSettings } from '../types/portfolio.ts';

interface NeonWaveCanvasProps {
  background: string;
  primaryColor: string;
  secondaryColor: string;
  isDark: boolean;
  activePage: PortfolioPage;
  settings: Wave3DSettings;
}

const PAGE_CAMERA_TARGETS: Record<PortfolioPage, { x: number; y: number; z: number; tilt: number }> = {
  home: { x: 0, y: 4.8, z: 12.2, tilt: -0.22 },
  work: { x: -1.8, y: 6.2, z: 11.4, tilt: -0.34 },
  skills: { x: 2.1, y: 5.5, z: 10.6, tilt: -0.28 },
  about: { x: -1.1, y: 4.2, z: 13.0, tilt: -0.18 },
  contact: { x: 1.4, y: 5.1, z: 11.8, tilt: -0.25 },
};

const WAVE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying float vElevation;
  varying float vDist;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float waveA = sin(pos.x * 0.34 + uTime * 0.85) * cos(pos.y * 0.28 + uTime * 0.65);
    float waveB = sin(pos.x * 0.16 - pos.y * 0.24 + uTime * 0.52) * 1.15;
    float waveC = cos(length(pos.xy * 0.18) - uTime * 1.05) * 0.45;

    vec2 pointerWorld = vec2(uPointer.x * 12.0, uPointer.y * 8.0);
    float pDist = length(pos.xy - pointerWorld);
    float ripple = exp(-pDist * 0.22) * sin(pDist * 1.6 - uTime * 3.0) * 0.85;

    float elevation = (waveA * 0.85 + waveB * 0.65 + waveC + ripple) * uIntensity;
    pos.z += elevation;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vElevation = elevation;
    vDist = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WAVE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uBg;
  uniform float uIsDark;

  varying vec2 vUv;
  varying float vElevation;
  varying float vDist;

  void main() {
    float crest = smoothstep(-0.7, 1.6, vElevation);
    vec3 waveColor = mix(uSecondary, uPrimary, crest);

    // Crisp procedural neon coordinate grid lines (WebGL1 & WebGL2 compatible)
    vec2 gridUv = vUv * vec2(36.0, 26.0);
    vec2 gridDist = abs(fract(gridUv - 0.5) - 0.5);
    float distScale = clamp(vDist * 0.0022, 0.018, 0.065);
    float line = 1.0 - smoothstep(0.0, distScale, min(gridDist.x, gridDist.y));
    float lineGlow = pow(clamp(line, 0.0, 1.0), 1.15);

    // Flowing horizontal energy scan band
    float scan = smoothstep(0.0, 0.08, 0.08 - abs(fract(vUv.y * 3.5 + crest * 0.12) - 0.5));

    // Edge & horizon fade so wave dissolves naturally into canvas background
    float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float fogFactor = smoothstep(42.0, 9.0, vDist);
    float mask = edgeX * edgeY * fogFactor;

    vec3 baseFill = mix(uBg, waveColor * 0.22, crest * (uIsDark > 0.5 ? 0.55 : 0.25));
    vec3 color = baseFill + waveColor * (lineGlow * (0.45 + crest * 0.85) + scan * 0.18);

    float alpha = clamp((0.18 + crest * 0.34 + lineGlow * 0.65) * mask * (uIsDark > 0.5 ? 0.92 : 0.48), 0.0, 0.95);
    gl_FragColor = vec4(color, alpha);
  }
`;

const RIBBON_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying float vCrest;
  varying float vFade;

  void main() {
    vec3 pos = position;
    float e = sin(pos.x * 0.26 + uTime * 0.72) * 0.9 + cos(pos.y * 0.32 - uTime * 0.55) * 0.65;
    pos.z += e * uIntensity * 0.75;
    vCrest = smoothstep(-1.0, 1.2, e);
    vFade = smoothstep(0.0, 0.22, uv.x) * smoothstep(1.0, 0.78, uv.x) * smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.8, uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform float uIsDark;
  varying float vCrest;
  varying float vFade;

  void main() {
    vec3 col = mix(uPrimary, uSecondary, vCrest);
    float alpha = (0.14 + vCrest * 0.26) * vFade * (uIsDark > 0.5 ? 1.0 : 0.42);
    gl_FragColor = vec4(col, alpha);
  }
`;

const _targetColorA = new THREE.Color();
const _targetColorB = new THREE.Color();
const _targetBg = new THREE.Color();

export function NeonWaveCanvas({
  background,
  primaryColor,
  secondaryColor,
  isDark,
  activePage,
  settings,
}: NeonWaveCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const propsRef = useRef({
    background,
    primaryColor,
    secondaryColor,
    isDark,
    activePage,
    settings,
  });

  useEffect(() => {
    propsRef.current = {
      background,
      primaryColor,
      secondaryColor,
      isDark,
      activePage,
      settings,
    };
  }, [background, primaryColor, secondaryColor, isDark, activePage, settings]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!settings.enabled || prefersReduced) {
      setFallbackActive(true);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly via renderer info string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    setFallbackActive(false);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      window.innerWidth < 768 ? 60 : 48,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      120,
    );
    camera.position.set(0, 4.8, 12.2);

    // Primary shader wave terrain
    const isNarrow = window.innerWidth < 768;
    const waveGeo = new THREE.PlaneGeometry(46, 30, isNarrow ? 56 : 96, isNarrow ? 40 : 68);
    const waveUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: propsRef.current.settings.intensity },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uPrimary: { value: new THREE.Color(propsRef.current.primaryColor) },
      uSecondary: { value: new THREE.Color(propsRef.current.secondaryColor) },
      uBg: { value: new THREE.Color(propsRef.current.background) },
      uIsDark: { value: propsRef.current.isDark ? 1 : 0 },
    };

    const waveMat = new THREE.ShaderMaterial({
      uniforms: waveUniforms,
      vertexShader: WAVE_VERTEX_SHADER,
      fragmentShader: WAVE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.rotation.x = -Math.PI * 0.43;
    waveMesh.position.set(0, -2.8, -4.5);
    scene.add(waveMesh);

    // Secondary floating neon wireframe ridge
    const ribbonGeo = new THREE.PlaneGeometry(38, 16, isNarrow ? 32 : 54, isNarrow ? 16 : 26);
    const ribbonUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: propsRef.current.settings.intensity },
      uPrimary: { value: new THREE.Color(propsRef.current.primaryColor) },
      uSecondary: { value: new THREE.Color(propsRef.current.secondaryColor) },
      uIsDark: { value: propsRef.current.isDark ? 1 : 0 },
    };

    const ribbonMat = new THREE.ShaderMaterial({
      uniforms: ribbonUniforms,
      vertexShader: RIBBON_VERTEX_SHADER,
      fragmentShader: RIBBON_FRAGMENT_SHADER,
      wireframe: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.rotation.x = -Math.PI * 0.36;
    ribbonMesh.position.set(0, -0.8, -8.5);
    scene.add(ribbonMesh);

    // Ambient floating photon particles
    const particleCount = isNarrow ? 80 : 170;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 34;
      pPositions[i * 3 + 1] = Math.random() * 14 - 3;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 20 - 4;
      pSpeeds[i] = 0.25 + Math.random() * 0.55;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color(propsRef.current.primaryColor),
      size: isNarrow ? 0.14 : 0.11,
      transparent: true,
      opacity: propsRef.current.isDark ? 0.65 : 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(pGeo, pMat);
    particles.frustumCulled = false;
    scene.add(particles);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        setFallbackActive(true);
      }
    }

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      pointerTarget.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerTarget.y = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      camera.fov = w < 768 ? 60 : 48;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setFallbackActive(true);
    };
    const handleContextRestored = () => {
      contextLost = false;
      setFallbackActive(false);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastNow = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 100);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - lastNow) / 1000, 0.08);
      lastNow = now;

      if (!contextLost) {
        const cur = propsRef.current;
        elapsed += delta * (cur.settings.speed || 1);

        // Exponentially damped pointer tracking
        pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, pointerTarget.x, 4.5, delta);
        pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, pointerTarget.y, 4.5, delta);

        // Smooth camera glide per active page tab
        const pageGoal = PAGE_CAMERA_TARGETS[cur.activePage] || PAGE_CAMERA_TARGETS.home;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          pageGoal.x + pointerCurrent.x * 1.15,
          2.6,
          delta,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          pageGoal.y + pointerCurrent.y * 0.55,
          2.6,
          delta,
        );
        camera.position.z = THREE.MathUtils.damp(camera.position.z, pageGoal.z, 2.6, delta);
        camera.lookAt(pointerCurrent.x * 0.6, -1.6 + pageGoal.tilt * 2.0, -5.0);

        // Smoothly interpolate theme colors into shaders
        _targetColorA.set(cur.primaryColor);
        _targetColorB.set(cur.secondaryColor);
        _targetBg.set(cur.background);

        waveUniforms.uTime.value = elapsed;
        waveUniforms.uIntensity.value = THREE.MathUtils.damp(
          waveUniforms.uIntensity.value,
          cur.settings.intensity,
          5,
          delta,
        );
        waveUniforms.uPointer.value.set(pointerCurrent.x, pointerCurrent.y);
        waveUniforms.uPrimary.value.lerp(_targetColorA, Math.min(delta * 5, 1));
        waveUniforms.uSecondary.value.lerp(_targetColorB, Math.min(delta * 5, 1));
        waveUniforms.uBg.value.lerp(_targetBg, Math.min(delta * 5, 1));
        waveUniforms.uIsDark.value = cur.isDark ? 1 : 0;

        ribbonMesh.visible = cur.settings.wireframe;
        ribbonUniforms.uTime.value = elapsed;
        ribbonUniforms.uIntensity.value = waveUniforms.uIntensity.value;
        ribbonUniforms.uPrimary.value.copy(waveUniforms.uPrimary.value);
        ribbonUniforms.uSecondary.value.copy(waveUniforms.uSecondary.value);
        ribbonUniforms.uIsDark.value = cur.isDark ? 1 : 0;

        particles.visible = cur.settings.particles;
        if (cur.settings.particles) {
          const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < particleCount; i++) {
            arr[i * 3 + 1] += pSpeeds[i] * delta * (cur.settings.speed || 1) * 0.7;
            if (arr[i * 3 + 1] > 10.5) {
              arr[i * 3 + 1] = -3.2;
            }
          }
          posAttr.needsUpdate = true;
          particles.rotation.y = elapsed * 0.02;
          pMat.color.copy(waveUniforms.uPrimary.value);
          pMat.opacity = cur.isDark ? 0.62 : 0.3;
        }

        try {
          renderer.render(scene, camera);
        } catch {
          contextLost = true;
          setFallbackActive(true);
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      waveGeo.dispose();
      waveMat.dispose();
      ribbonGeo.dispose();
      ribbonMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [settings.enabled]);

  return (
    <>
      <div
        ref={mountRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
      />
      {fallbackActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse 75% 48% at 50% 85%, color-mix(in srgb, ${primaryColor} 20%, transparent), transparent 72%), radial-gradient(ellipse 60% 40% at 80% 15%, color-mix(in srgb, ${secondaryColor} 18%, transparent), transparent 70%)`,
          }}
        />
      )}
    </>
  );
}
