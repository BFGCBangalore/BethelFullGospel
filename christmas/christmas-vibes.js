/* =========================================================
   Bethel Full Gospel Church — Seasonal Christmas Vibes Engine
   Volumetric Optical Lighting, Bokeh & Snow-Wind Canvas Engine
   ========================================================= */
(function () {
  "use strict";

  const currentScript = document.currentScript;
  const assetBaseUrl = currentScript && currentScript.src
    ? new URL("assets/", currentScript.src).href
    : "./christmas/assets/";

  const VALID_STYLES = ["season", "snow_vibe", "starlight", "christmas_day"];
  const VALID_INTENSITIES = ["subtle", "classic", "festive"];
  const VALID_SNOW = ["none", "dust", "snow", "crystal", "sparkle", "wind", "smoke"];

  function parseHubConfig(rawCfg) {
    const features = (rawCfg && rawCfg.features) || {};
    const emergency = (rawCfg && rawCfg.emergency) || {};
    return {
      enabled: !!features.christmas_vibes,
      style: VALID_STYLES.includes(features.christmas_style) ? features.christmas_style : "season",
      intensity: VALID_INTENSITIES.includes(features.christmas_intensity) ? features.christmas_intensity : "classic",
      snowType: VALID_SNOW.includes(features.christmas_snow_type) ? features.christmas_snow_type : "dust",
      blackout: !!emergency.blackout
    };
  }

  function createEngine(hostEl, opts = {}) {
    const isFixed = !!opts.fixedSize;
    const isPreview = !!opts.isPreview;

    const overlayEl = document.createElement("div");
    overlayEl.className = "xmas-overlay";
    overlayEl.setAttribute("aria-hidden", "true");
    overlayEl.innerHTML = `
      <img class="xmas-backdrop xmas-backdrop-snow" src="${assetBaseUrl}snow-bg.jpg" alt="">
      <img class="xmas-backdrop xmas-backdrop-christmas" src="${assetBaseUrl}christmas-day-bg.jpg" alt="">
      <div class="xmas-ambient"></div>
      <div class="xmas-vignette"></div>
      <canvas class="xmas-canvas"></canvas>
    `;
    hostEl.appendChild(overlayEl);

    const canvas = overlayEl.querySelector(".xmas-canvas");
    const ctx = canvas.getContext("2d");

    let W = isFixed ? opts.fixedSize.w : (hostEl.clientWidth || window.innerWidth || 1280);
    let H = isFixed ? opts.fixedSize.h : (hostEl.clientHeight || window.innerHeight || 720);

    let cfg = {
      enabled: false,
      style: "season",
      intensity: "classic",
      snowType: "dust",
      blackout: false
    };

    let rafId = null;
    let snowParticles = [];
    let bokehOrbs = [];
    let skyStars = [];
    let fairyGlints = [];
    let fogClouds = [];
    let smokePlumes = [];
    let originalHighlight = null;

    function scaleK() {
      return Math.max(0.32, Math.min(1.4, W / 1400));
    }

    function resize() {
      if (isFixed) {
        W = opts.fixedSize.w;
        H = opts.fixedSize.h;
      } else {
        W = hostEl.clientWidth || window.innerWidth || 1280;
        H = hostEl.clientHeight || window.innerHeight || 720;
      }
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
    }

    if (!isFixed) {
      if (typeof ResizeObserver !== "undefined" && hostEl !== document.body) {
        new ResizeObserver(() => {
          resize();
          rebuildScenePools();
        }).observe(hostEl);
      } else {
        window.addEventListener("resize", () => {
          resize();
          rebuildScenePools();
        });
      }
    }

    function intMul() {
      return { subtle: 0.55, classic: 0.82, festive: 1.0 }[cfg.intensity] || 0.82;
    }

    // ── Optical Bokeh Orbs (Candlelight / Stage Depth) ──
    function createBokehOrb() {
      const k = scaleK();
      const palette = cfg.style === "snow_vibe"
        ? [[147, 197, 253], [224, 242, 254], [186, 230, 253]]
        : cfg.style === "starlight"
          ? [[253, 224, 71], [147, 197, 253], [251, 191, 36]]
          : [[251, 191, 36], [245, 158, 11], [253, 230, 138], [244, 63, 94]];

      const color = palette[Math.floor(Math.random() * palette.length)];
      // Cluster naturally along lower third and side margins so center text stays pristine
      const edgeBand = Math.random();
      let x;
      let y;
      if (edgeBand < 0.55) {
        x = Math.random() * W;
        y = H * (0.72 + Math.random() * 0.30);
      } else if (edgeBand < 0.78) {
        x = Math.random() * W * 0.20;
        y = H * (0.15 + Math.random() * 0.82);
      } else {
        x = W * (0.80 + Math.random() * 0.20);
        y = H * (0.15 + Math.random() * 0.82);
      }

      return {
        x,
        y,
        r: (18 + Math.random() * 44) * k,
        vx: (Math.random() - 0.5) * 0.18 * k,
        vy: -(0.08 + Math.random() * 0.22) * k,
        phase: Math.random() * Math.PI * 2,
        freq: 0.008 + Math.random() * 0.012,
        alpha: 0.05 + Math.random() * 0.09,
        color
      };
    }

    // ── Sky Stars & Fairy Glints ──
    function createSkyStar() {
      const k = scaleK();
      return {
        x: Math.random() * W,
        y: Math.random() * H * 0.55,
        r: (0.7 + Math.random() * 1.4) * k,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.03,
        alpha: 0.25 + Math.random() * 0.55
      };
    }

    function createFairyGlint() {
      const k = scaleK();
      return {
        x: W * (0.04 + Math.random() * 0.92),
        y: H * (0.02 + Math.random() * 0.16),
        r: (3 + Math.random() * 6) * k,
        phase: Math.random() * Math.PI * 2,
        speed: 0.025 + Math.random() * 0.04,
        alpha: 0.22 + Math.random() * 0.45
      };
    }

    // ── Huge Mid-Slow Himalayan Snow Smoke (Multi-lobe billowing clouds) ──
    function createSmokePlume(isForeground = false) {
      const k = scaleK();
      const palette = cfg.style === "season"
        ? [[226, 232, 240], [203, 213, 225], [248, 250, 252]]
        : [[226, 232, 240], [186, 230, 253], [241, 245, 249]];
      const color = palette[Math.floor(Math.random() * palette.length)];

      const radius = isForeground
        ? (180 + Math.random() * 170) * k
        : (250 + Math.random() * 230) * k;

      // Build 3-4 coherent sub-lobes per cloud so it looks like organic rolling mountain mist
      const lobes = [];
      const lobeCount = 4;
      for (let j = 0; j < lobeCount; j++) {
        lobes.push({
          ox: (Math.random() - 0.5) * radius * 1.15,
          oy: (Math.random() - 0.5) * radius * 0.34,
          scaleR: 0.58 + Math.random() * 0.48
        });
      }

      return {
        x: Math.random() * (W + radius * 3) - radius * 1.5,
        y: H * (isForeground ? (0.44 + Math.random() * 0.46) : (0.30 + Math.random() * 0.56)),
        r: radius,
        aspectY: isForeground ? (0.36 + Math.random() * 0.14) : (0.44 + Math.random() * 0.18),
        vx: (isForeground ? (0.55 + Math.random() * 0.45) : (0.28 + Math.random() * 0.32)) * k,
        vyAmp: (0.14 + Math.random() * 0.18) * k,
        phase: Math.random() * Math.PI * 2,
        freq: 0.005 + Math.random() * 0.006,
        breatheAmp: 0.09 + Math.random() * 0.10,
        alpha: isForeground ? (0.09 + Math.random() * 0.06) : (0.11 + Math.random() * 0.07),
        isForeground,
        lobes,
        color
      };
    }

    function drawHimalayanMistWaves(t, m) {
      const k = scaleK();
      const waves = [
        { baseY: H * 0.62, amp1: 28 * k, amp2: 16 * k, speed: 0.24, alpha: 0.16 * m, color: "186, 230, 253" },
        { baseY: H * 0.74, amp1: 36 * k, amp2: 20 * k, speed: -0.34, alpha: 0.22 * m, color: "226, 232, 240" }
      ];

      ctx.globalCompositeOperation = "screen";
      for (let wIdx = 0; wIdx < waves.length; wIdx++) {
        const wv = waves[wIdx];
        const grad = ctx.createLinearGradient(0, wv.baseY - wv.amp1 - wv.amp2, 0, H);
        grad.addColorStop(0, `rgba(${wv.color}, 0)`);
        grad.addColorStop(0.28, `rgba(${wv.color}, ${(wv.alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(0.68, `rgba(${wv.color}, ${wv.alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(148, 163, 184, ${(wv.alpha * 0.45).toFixed(3)})`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, H);
        const step = Math.max(16, Math.round(W / 32));
        for (let x = 0; x <= W + step; x += step) {
          const y = wv.baseY
            + Math.sin(x * 0.0032 + t * wv.speed + wIdx * 1.8) * wv.amp1
            + Math.cos(x * 0.0068 - t * wv.speed * 1.4) * wv.amp2;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
    }

    // ── Volumetric Fog Clouds (for Winter Snow & Wind) ──
    function createFogCloud() {
      const k = scaleK();
      return {
        x: Math.random() * W * 1.4 - W * 0.2,
        y: H * (0.58 + Math.random() * 0.42),
        rx: (220 + Math.random() * 260) * k,
        ry: (55 + Math.random() * 75) * k,
        speed: (0.45 + Math.random() * 0.85) * k,
        alpha: 0.035 + Math.random() * 0.045
      };
    }

    // ── Snow & Wind Particle Factory ──
    function createSnowParticle(randomPos) {
      const type = cfg.snowType;
      const k = scaleK();

      if (type === "wind") {
        const roll = Math.random();
        let layer = "mid";
        let r;
        let vx;
        let vy;
        let alpha;

        if (roll < 0.50) {
          layer = "back";
          r = (0.9 + Math.random() * 1.3) * k;
          vx = (6.5 + Math.random() * 6.5) * k;
          vy = (2.0 + Math.random() * 2.2) * k;
          alpha = 0.22 + Math.random() * 0.34;
        } else if (roll < 0.87) {
          layer = "mid";
          r = (2.2 + Math.random() * 3.0) * k;
          vx = (9.0 + Math.random() * 6.5) * k;
          vy = (2.8 + Math.random() * 2.6) * k;
          alpha = 0.38 + Math.random() * 0.44;
        } else {
          layer = "fore";
          r = (11 + Math.random() * 17) * k;
          vx = (12.5 + Math.random() * 7.5) * k;
          vy = (3.8 + Math.random() * 3.0) * k;
          alpha = 0.11 + Math.random() * 0.15;
        }

        let x;
        let y;
        if (randomPos) {
          x = Math.random() * (W + 160) - 80;
          y = Math.random() * (H + 100) - 50;
        } else if (Math.random() < 0.64) {
          x = -40 * k - Math.random() * 120 * k;
          y = Math.random() * H * 0.95;
        } else {
          x = Math.random() * W * 0.92;
          y = -30 * k - Math.random() * 50 * k;
        }

        return {
          layer, x, y, r, vx, vy,
          amp: (0.4 + Math.random() * 1.4) * k,
          freq: 0.018 + Math.random() * 0.025,
          phase: Math.random() * Math.PI * 2,
          alpha, rot: 0, rotSpeed: 0, isGold: false
        };
      }

      if (type === "smoke") {
        // Fine Himalayan spindrift powder motes riding the mountain mist currents
        const fromLeft = !randomPos && Math.random() < 0.55;
        return {
          layer: "mid",
          x: randomPos ? Math.random() * W : (fromLeft ? -15 * k : Math.random() * W),
          y: randomPos ? Math.random() * H : (fromLeft ? Math.random() * H * 0.9 : -15 * k),
          r: (1.0 + Math.random() * 2.2) * k,
          vx: (0.75 + Math.random() * 0.85) * k,
          vy: (0.22 + Math.random() * 0.35) * k,
          amp: (0.25 + Math.random() * 0.55) * k,
          freq: 0.010 + Math.random() * 0.015,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + Math.random() * 0.45,
          rot: 0, rotSpeed: 0, isGold: false
        };
      }

      let x = Math.random() * W;
      if (cfg.style === "season" && Math.random() < 0.5) {
        x = Math.random() < 0.5 ? Math.random() * W * 0.25 : W * 0.75 + Math.random() * W * 0.25;
      }
      const y = randomPos ? Math.random() * H : -25 * k - Math.random() * 40 * k;

      const isGold = type === "sparkle"
        ? Math.random() < 0.45
        : (type === "dust" ? Math.random() < 0.65 : false);

      let r;
      let vy;
      let vx = 0;
      if (type === "dust") {
        r = (1.1 + Math.random() * 1.9) * k;
        vy = (0.20 + Math.random() * 0.42) * k;
        vx = (Math.random() - 0.5) * 0.25 * k;
      } else if (type === "crystal") {
        r = (4.2 + Math.random() * 5.8) * k;
        vy = (0.45 + Math.random() * 0.80) * k;
      } else {
        const depth = Math.random();
        r = (depth < 0.2 ? (4.5 + Math.random() * 4.5) : (1.5 + Math.random() * 2.8)) * k;
        vy = (0.38 + Math.random() * 0.85) * k;
      }

      return {
        layer: "mid", x, y, r, vx, vy,
        amp: (0.22 + Math.random() * 0.6) * k,
        freq: 0.008 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.52,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.015,
        isGold
      };
    }

    function getSnowTargetCount() {
      if (cfg.snowType === "none") return 0;
      const base = { subtle: 24, classic: 48, festive: 78 }[cfg.intensity] || 48;
      if (cfg.snowType === "wind") return Math.round(base * 3.1);
      if (cfg.snowType === "smoke") return Math.round(base * 1.45);
      if (cfg.snowType === "dust") return Math.round(base * 1.15);
      if (cfg.snowType === "crystal") return Math.round(base * 0.72);
      return base;
    }

    function rebuildScenePools() {
      const m = intMul();

      // Bokeh orbs
      const orbCount = cfg.style === "season"
        ? Math.round(16 * m)
        : (cfg.style === "christmas_day" ? Math.round(10 * m) : (cfg.style === "starlight" ? Math.round(7 * m) : 0));
      bokehOrbs = [];
      for (let i = 0; i < orbCount; i++) bokehOrbs.push(createBokehOrb());

      // Sky stars
      const starCount = cfg.style === "starlight" ? Math.round(42 * m) : (cfg.style === "season" ? Math.round(14 * m) : 0);
      skyStars = [];
      for (let i = 0; i < starCount; i++) skyStars.push(createSkyStar());

      // Fairy glints
      const glintCount = cfg.style === "christmas_day" ? Math.round(20 * m) : 0;
      fairyGlints = [];
      for (let i = 0; i < glintCount; i++) fairyGlints.push(createFairyGlint());

      // Volumetric snow mist clouds
      const fogCount = (cfg.style === "snow_vibe" || cfg.snowType === "wind") ? Math.round(7 * m) : 0;
      fogClouds = [];
      for (let i = 0; i < fogCount; i++) fogClouds.push(createFogCloud());

      // Huge mid-slow snow smoke plumes
      smokePlumes = [];
      if (cfg.snowType === "smoke") {
        const backSmoke = Math.round(16 * m);
        const foreSmoke = Math.round(10 * m);
        for (let i = 0; i < backSmoke; i++) smokePlumes.push(createSmokePlume(false));
        for (let i = 0; i < foreSmoke; i++) smokePlumes.push(createSmokePlume(true));
      }

      // Snow particles
      const snowCount = getSnowTargetCount();
      snowParticles = [];
      for (let i = 0; i < snowCount; i++) snowParticles.push(createSnowParticle(true));
    }

    // ── Volumetric Optical Renderers ──
    function drawOpticalBokeh(orb, t) {
      const pulse = 0.7 + 0.3 * Math.sin(t * 1.4 + orb.phase);
      const a = orb.alpha * intMul() * pulse;
      const [r, g, b] = orb.color;

      // Optical aperture bokeh: soft fill + brighter rim ring
      const grad = ctx.createRadialGradient(orb.x, orb.y, orb.r * 0.1, orb.x, orb.y, orb.r);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(a * 0.45).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(${r}, ${g}, ${b}, ${(a * 0.35).toFixed(3)})`);
      grad.addColorStop(0.90, `rgba(${r}, ${g}, ${b}, ${(a * 0.95).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawBethlehemStar(t, strength) {
      const k = scaleK();
      const sx = W * 0.5;
      const sy = H * 0.115;
      const pulse = 0.88 + 0.12 * Math.sin(t * 0.9);
      const s = strength * intMul() * pulse;

      // 1. Wide atmospheric gold-amber bloom
      const outerR = 230 * k * strength;
      const bloom = ctx.createRadialGradient(sx, sy, 0, sx, sy, outerR);
      bloom.addColorStop(0, `rgba(255, 251, 235, ${(0.55 * s).toFixed(3)})`);
      bloom.addColorStop(0.18, `rgba(253, 224, 71, ${(0.32 * s).toFixed(3)})`);
      bloom.addColorStop(0.5, `rgba(245, 158, 11, ${(0.11 * s).toFixed(3)})`);
      bloom.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Volumetric downward & radial light shafts (God rays)
      const rayCount = cfg.style === "starlight" ? 12 : 6;
      for (let i = 0; i < rayCount; i++) {
        const angle = (i / rayCount) * Math.PI * 2 + Math.sin(t * 0.15 + i) * 0.04;
        const rayLen = (160 + (i % 3) * 85 + Math.sin(t * 0.7 + i * 1.7) * 35) * k * strength;
        const spread = 0.045 + (i % 2) * 0.025;
        const rayAlpha = (0.065 + 0.035 * Math.sin(t * 0.9 + i * 2.1)) * s;

        const ex = sx + Math.cos(angle) * rayLen;
        const ey = sy + Math.sin(angle) * rayLen;
        const rayGrad = ctx.createLinearGradient(sx, sy, ex, ey);
        rayGrad.addColorStop(0, `rgba(254, 240, 138, ${rayAlpha.toFixed(3)})`);
        rayGrad.addColorStop(1, "rgba(254, 240, 138, 0)");

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(angle - spread) * rayLen, sy + Math.sin(angle - spread) * rayLen);
        ctx.lineTo(sx + Math.cos(angle + spread) * rayLen, sy + Math.sin(angle + spread) * rayLen);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Crisp 4-point diffraction star spikes
      const vLen = 92 * k * strength * pulse;
      const hLen = 72 * k * strength * pulse;
      const spikeW = 2.4 * k;

      const vGrad = ctx.createLinearGradient(sx, sy - vLen, sx, sy + vLen);
      vGrad.addColorStop(0, "rgba(255,255,255,0)");
      vGrad.addColorStop(0.5, `rgba(255,251,235,${(0.92 * s).toFixed(3)})`);
      vGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.moveTo(sx, sy - vLen);
      ctx.quadraticCurveTo(sx + spikeW, sy, sx, sy + vLen);
      ctx.quadraticCurveTo(sx - spikeW, sy, sx, sy - vLen);
      ctx.fill();

      const hGrad = ctx.createLinearGradient(sx - hLen, sy, sx + hLen, sy);
      hGrad.addColorStop(0, "rgba(255,255,255,0)");
      hGrad.addColorStop(0.5, `rgba(255,251,235,${(0.88 * s).toFixed(3)})`);
      hGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(sx - hLen, sy);
      ctx.quadraticCurveTo(sx, sy + spikeW, sx + hLen, sy);
      ctx.quadraticCurveTo(sx, sy - spikeW, sx - hLen, sy);
      ctx.fill();
    }

    function drawCrystal(cx, cy, r, rot, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(240, 249, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, r * 0.14);
      ctx.lineCap = "round";

      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();

        const b = r * 0.52;
        const tip = r * 0.28;
        ctx.beginPath();
        ctx.moveTo(b, 0); ctx.lineTo(b + tip * 0.65, tip);
        ctx.moveTo(b, 0); ctx.lineTo(b + tip * 0.65, -tip);
        ctx.moveTo(-b, 0); ctx.lineTo(-b - tip * 0.65, tip);
        ctx.moveTo(-b, 0); ctx.lineTo(-b - tip * 0.65, -tip);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawFrame(now) {
      if (!cfg.enabled || cfg.blackout) {
        stop();
        return;
      }

      const t = (now || performance.now()) * 0.001;
      const m = intMul();
      ctx.clearRect(0, 0, W, H);

      // ── 1. Volumetric Drifting Mist & Huge Mid-Slow Snow Smoke ──
      if (fogClouds.length > 0) {
        ctx.globalCompositeOperation = "source-over";
        for (let i = 0; i < fogClouds.length; i++) {
          const f = fogClouds[i];
          f.x += f.speed * (cfg.snowType === "wind" ? 1.8 : 0.7);
          if (f.x - f.rx > W) f.x = -f.rx;

          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(1, f.ry / f.rx);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, f.rx);
          g.addColorStop(0, `rgba(226, 232, 240, ${(f.alpha * m).toFixed(3)})`);
          g.addColorStop(1, "rgba(226, 232, 240, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, f.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (cfg.snowType === "smoke") {
        drawHimalayanMistWaves(t, m);
      }

      if (smokePlumes.length > 0) {
        ctx.globalCompositeOperation = "screen";
        for (let i = 0; i < smokePlumes.length; i++) {
          const sm = smokePlumes[i];
          sm.phase += sm.freq;
          sm.x += sm.vx;
          const yShift = Math.sin(sm.phase) * sm.vyAmp * 14;
          const scalePulse = 1 + Math.sin(sm.phase * 0.7) * sm.breatheAmp;

          if (sm.x - sm.r * 2.0 > W) {
            sm.x = -sm.r * 2.0;
          }

          const [sr, sg, sb] = sm.color;
          const a = sm.alpha * m;

          for (let l = 0; l < sm.lobes.length; l++) {
            const lb = sm.lobes[l];
            const drawR = sm.r * lb.scaleR * scalePulse;
            ctx.save();
            ctx.translate(sm.x + lb.ox, sm.y + yShift + lb.oy);
            ctx.scale(1.6, sm.aspectY);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, drawR);
            g.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${a.toFixed(3)})`);
            g.addColorStop(0.36, `rgba(${sr}, ${sg}, ${sb}, ${(a * 0.58).toFixed(3)})`);
            g.addColorStop(0.72, `rgba(${sr}, ${sg}, ${sb}, ${(a * 0.18).toFixed(3)})`);
            g.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, drawR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // ── 2. Additive Optical Lighting (Starlight, Sky Stars, Fairy Glints, Bokeh) ──
      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < skyStars.length; i++) {
        const s = skyStars[i];
        const tw = 0.35 + 0.65 * Math.sin(t * s.speed * 60 + s.phase);
        ctx.fillStyle = `rgba(255, 251, 235, ${(s.alpha * tw * m).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (cfg.style === "starlight") {
        drawBethlehemStar(t, 1.0);
      } else if (cfg.style === "christmas_day") {
        drawBethlehemStar(t, 0.58);
      } else if (cfg.style === "season") {
        drawBethlehemStar(t, 0.32);
      }

      for (let i = 0; i < fairyGlints.length; i++) {
        const fg = fairyGlints[i];
        const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * fg.speed * 60 + fg.phase), 2);
        const a = fg.alpha * tw * m;
        const g = ctx.createRadialGradient(fg.x, fg.y, 0, fg.x, fg.y, fg.r * 2.5);
        g.addColorStop(0, `rgba(255, 251, 235, ${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(251, 191, 36, ${(a * 0.55).toFixed(3)})`);
        g.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fg.x, fg.y, fg.r * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < bokehOrbs.length; i++) {
        const orb = bokehOrbs[i];
        orb.x += orb.vx + Math.sin(t * 0.5 + orb.phase) * 0.08;
        orb.y += orb.vy;
        if (orb.y + orb.r < H * 0.1) {
          bokehOrbs[i] = createBokehOrb();
          bokehOrbs[i].y = H + bokehOrbs[i].r;
        }
        drawOpticalBokeh(orb, t);
      }

      // ── 3. Snow & Wind Particles ──
      if (cfg.snowType !== "none") {
        const isWind = cfg.snowType === "wind";
        const windSurge = isWind ? (0.8 + 0.42 * Math.sin(t * 0.72) + 0.20 * Math.sin(t * 1.9)) : 1.0;

        for (let i = 0; i < snowParticles.length; i++) {
          const p = snowParticles[i];
          p.phase += p.freq;
          p.rot += p.rotSpeed;

          const cxDist = Math.abs(p.x - W * 0.5) / (W * 0.5);
          const cyDist = Math.abs(p.y - H * 0.52) / (H * 0.48);
          const centerSoften = (cxDist < 0.56 && cyDist < 0.54) ? (isWind ? 0.5 : 0.42) : 1.0;

          if (isWind) {
            const vx = p.vx * windSurge;
            const vy = p.vy + Math.sin(p.phase) * p.amp;
            p.x += vx;
            p.y += vy;

            const a = Math.min(0.9, p.alpha * m * centerSoften);

            if (p.layer === "back") {
              ctx.globalCompositeOperation = "source-over";
              const tailX = p.x - vx * 2.4;
              const tailY = p.y - vy * 2.4;
              const lg = ctx.createLinearGradient(tailX, tailY, p.x, p.y);
              lg.addColorStop(0, "rgba(241, 245, 249, 0)");
              lg.addColorStop(1, `rgba(241, 245, 249, ${(a * 0.82).toFixed(3)})`);
              ctx.strokeStyle = lg;
              ctx.lineWidth = p.r;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            } else {
              ctx.globalCompositeOperation = p.layer === "fore" ? "lighter" : "source-over";
              const gr = p.layer === "fore" ? p.r * 1.35 : p.r * 1.6;
              const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
              rg.addColorStop(0, `rgba(248, 250, 252, ${a.toFixed(3)})`);
              rg.addColorStop(0.55, `rgba(226, 232, 240, ${(a * 0.38).toFixed(3)})`);
              rg.addColorStop(1, "rgba(226, 232, 240, 0)");
              ctx.fillStyle = rg;
              ctx.beginPath();
              ctx.arc(p.x, p.y, gr, 0, Math.PI * 2);
              ctx.fill();
            }

            if (p.x > W + 70 || p.y > H + 70) {
              snowParticles[i] = createSnowParticle(false);
            }
          } else if (cfg.snowType === "smoke") {
            // Coherent Himalayan spindrift wave field
            const waveOffset = Math.sin(p.x * 0.0028 - t * 0.85) * p.amp * 1.8 + Math.cos(p.y * 0.004 + t * 0.55) * p.amp;
            p.x += p.vx;
            p.y += p.vy + waveOffset * 0.35;

            const a = Math.min(0.9, p.alpha * m * centerSoften);
            ctx.globalCompositeOperation = "source-over";
            const gr = p.r * 1.75;
            const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
            rg.addColorStop(0, `rgba(248, 250, 252, ${a.toFixed(3)})`);
            rg.addColorStop(0.45, `rgba(186, 230, 253, ${(a * 0.45).toFixed(3)})`);
            rg.addColorStop(1, "rgba(186, 230, 253, 0)");
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(p.x, p.y, gr, 0, Math.PI * 2);
            ctx.fill();

            if (p.y > H + 30 || p.x > W + 30) {
              snowParticles[i] = createSnowParticle(false);
            }
          } else {
            p.x += p.vx + Math.sin(p.phase) * p.amp;
            p.y += p.vy;

            const twinkle = (cfg.snowType === "sparkle" || p.isGold)
              ? 0.5 + 0.5 * Math.sin(p.phase * 3.1 + i)
              : 1.0;
            const a = Math.min(0.95, p.alpha * m * centerSoften * twinkle);

            if (cfg.snowType === "crystal" && !p.isGold) {
              ctx.globalCompositeOperation = "source-over";
              drawCrystal(p.x, p.y, p.r, p.rot, a * 0.85);
            } else {
              ctx.globalCompositeOperation = (p.isGold || cfg.snowType === "dust") ? "lighter" : "source-over";
              const rgb = p.isGold ? "253, 224, 71" : "248, 250, 252";
              const gr = (p.isGold || cfg.snowType === "dust") ? p.r * 2.5 : p.r * 1.65;
              const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
              rg.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`);
              rg.addColorStop(0.5, `rgba(${rgb}, ${(a * 0.42).toFixed(3)})`);
              rg.addColorStop(1, `rgba(${rgb}, 0)`);
              ctx.fillStyle = rg;
              ctx.beginPath();
              ctx.arc(p.x, p.y, gr, 0, Math.PI * 2);
              ctx.fill();
            }

            if (p.y > H + 30 || p.x < -40 || p.x > W + 40) {
              snowParticles[i] = createSnowParticle(false);
            }
          }
        }
      }

      ctx.globalCompositeOperation = "source-over";
      rafId = requestAnimationFrame(drawFrame);
    }

    function start() {
      if (rafId) return;
      resize();
      rebuildScenePools();
      rafId = requestAnimationFrame(drawFrame);
    }

    function stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.clearRect(0, 0, W, H);
    }

    function applySanctuaryOverride(active) {
      if (isPreview) return;
      const isSongPresenter = !!document.getElementById("slideCanvas");
      if (!isSongPresenter) return;

      document.body.classList.toggle("xmas-sanctuary-active", active);
      const root = document.documentElement;
      if (originalHighlight === null) {
        originalHighlight = getComputedStyle(root).getPropertyValue("--highlight").trim() || "#6c5cff";
      }
      root.style.setProperty("--highlight", active ? "#fbbf24" : originalHighlight);
    }

    function update(nextCfg) {
      const prevStyle = cfg.style;
      const prevInt = cfg.intensity;
      const prevSnow = cfg.snowType;

      cfg = { ...cfg, ...nextCfg };
      const active = cfg.enabled && !cfg.blackout;

      overlayEl.className = [
        "xmas-overlay",
        active ? "active" : "",
        `xmas-style-${cfg.style}`,
        `xmas-intensity-${cfg.intensity}`,
        cfg.snowType === "smoke" ? "xmas-snow-smoke" : ""
      ].filter(Boolean).join(" ");

      applySanctuaryOverride(active);

      if (!active) {
        stop();
        return;
      }

      if (!rafId || prevStyle !== cfg.style || prevInt !== cfg.intensity || prevSnow !== cfg.snowType) {
        resize();
        rebuildScenePools();
      }
      start();
    }

    return {
      update,
      destroy() {
        stop();
        overlayEl.remove();
      }
    };
  }

  let mainEngine = null;

  function ensureMainEngine() {
    if (mainEngine) return mainEngine;
    const slideCanvas = document.getElementById("slideCanvas");
    if (slideCanvas) {
      mainEngine = createEngine(slideCanvas, { fixedSize: { w: 1920, h: 1080 } });
    } else {
      mainEngine = createEngine(document.body, {});
    }
    return mainEngine;
  }

  function applyFromHubConfig(rawCfg) {
    const parsed = parseHubConfig(rawCfg);
    ensureMainEngine().update(parsed);
  }

  function readAndApplyFromStorage() {
    try {
      const raw = localStorage.getItem("bfgc_hub_config");
      applyFromHubConfig(raw ? JSON.parse(raw) : null);
    } catch (e) {
      applyFromHubConfig(null);
    }
  }

  window.ChristmasVibes = {
    applyFromHubConfig,
    readAndApplyFromStorage,
    refreshTheme: function () {
      readAndApplyFromStorage();
    },
    createPreview: function (containerEl) {
      return createEngine(containerEl, { isPreview: true });
    }
  };

  // Auto-init only on presenter pages (pages that don't opt out via data-xmas-manual)
  if (!document.documentElement.hasAttribute("data-xmas-manual")) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", readAndApplyFromStorage);
    } else {
      readAndApplyFromStorage();
    }
  }
})();
