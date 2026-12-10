(function () {
  function rotatePoint(p, rx, ry) {
    // Rotate around Y then X
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = p[0] * cosY + p[2] * sinY;
    const z1 = -p[0] * sinY + p[2] * cosY;

    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = p[1] * cosX - z1 * sinX;
    const z2 = p[1] * sinX + z1 * cosX;

    return [x1, y2, z2];
  }

  function makeBox(cx, cy, cz, sx, sy, sz) {
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const verts = [
      [cx - hx, cy - hy, cz - hz],
      [cx + hx, cy - hy, cz - hz],
      [cx + hx, cy + hy, cz - hz],
      [cx - hx, cy + hy, cz - hz],
      [cx - hx, cy - hy, cz + hz],
      [cx + hx, cy - hy, cz + hz],
      [cx + hx, cy + hy, cz + hz],
      [cx - hx, cy + hy, cz + hz],
    ];
    const faces = [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [1, 2, 6, 5],
      [0, 4, 7, 3],
    ];
    return { verts, faces };
  }

  function mergeParts(parts) {
    const verts = [];
    const faces = [];
    for (const part of parts) {
      const offset = verts.length;
      for (const v of part.verts) verts.push(v);
      for (const f of part.faces) faces.push(f.map((idx) => idx + offset));
    }
    return { verts, faces };
  }

  function makePrismRing(segments, rInner, rOuter, height, twist = 0, teeth = 0) {
    const verts = [];
    const faces = [];
    const halfH = height / 2;

    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const toothBoost = teeth > 0 && i % 2 === 0 ? 0.24 : 0;
      const ro0 = rOuter + toothBoost;
      const ro1 = rOuter + (teeth > 0 && (i + 1) % 2 === 0 ? 0.24 : 0);

      const base = verts.length;
      // bottom inner, bottom outer, top outer (twisted), top inner (twisted)
      verts.push([Math.cos(a0) * rInner, -halfH, Math.sin(a0) * rInner]);
      verts.push([Math.cos(a0) * ro0, -halfH, Math.sin(a0) * ro0]);
      verts.push([Math.cos(a0 + twist) * ro0, halfH, Math.sin(a0 + twist) * ro0]);
      verts.push([Math.cos(a0 + twist) * rInner, halfH, Math.sin(a0 + twist) * rInner]);

      verts.push([Math.cos(a1) * rInner, -halfH, Math.sin(a1) * rInner]);
      verts.push([Math.cos(a1) * ro1, -halfH, Math.sin(a1) * ro1]);
      verts.push([Math.cos(a1 + twist) * ro1, halfH, Math.sin(a1 + twist) * ro1]);
      verts.push([Math.cos(a1 + twist) * rInner, halfH, Math.sin(a1 + twist) * rInner]);

      // Outer, inner, top, bottom quads
      faces.push([base + 1, base + 2, base + 6, base + 5]);
      faces.push([base + 0, base + 4, base + 7, base + 3]);
      faces.push([base + 3, base + 7, base + 6, base + 2]);
      faces.push([base + 0, base + 1, base + 5, base + 4]);
    }
    return { verts, faces };
  }

  function buildMesh(kind) {
    switch (kind) {
      case "gear":
        return mergeParts([
          makePrismRing(24, 0.72, 1.18, 0.42, 0, 12),
          makePrismRing(14, 0.2, 0.48, 0.56, 0, 7),
          makeBox(0, 0, 0, 0.25, 0.7, 0.25),
        ]);
      case "lamp":
        return mergeParts([
          makePrismRing(18, 0.55, 0.85, 0.65, 0.45, 0),
          makePrismRing(18, 0.42, 0.72, 0.65, 0.5, 0),
          makeBox(0, -0.58, 0, 1.35, 0.16, 1.35),
          makeBox(0, 0.55, 0, 0.72, 0.12, 0.72),
        ]);
      case "drone":
        return mergeParts([
          makeBox(0, 0, 0, 1.5, 0.2, 0.65),
          makeBox(-0.85, 0.15, -0.65, 0.8, 0.14, 0.25),
          makeBox(0.85, 0.15, -0.65, 0.8, 0.14, 0.25),
          makeBox(-0.85, 0.15, 0.65, 0.8, 0.14, 0.25),
          makeBox(0.85, 0.15, 0.65, 0.8, 0.14, 0.25),
          makeBox(0, -0.34, 0.15, 0.65, 0.55, 0.55),
        ]);
      case "organizer":
        return mergeParts([
          makeBox(0, -0.45, 0, 1.9, 0.2, 1.25),
          makeBox(-0.55, 0.1, -0.25, 0.65, 0.95, 0.6),
          makeBox(0.18, -0.05, 0.2, 0.7, 0.65, 0.55),
          makeBox(0.68, 0.25, -0.2, 0.45, 1.2, 0.55),
        ]);
      case "planter":
        return mergeParts([
          makePrismRing(10, 0.52, 0.88, 1.15, 0.22, 0),
          makeBox(0, -0.62, 0, 1.45, 0.18, 1.45),
        ]);
      case "stand":
        return mergeParts([
          makeBox(0, -0.55, 0.1, 1.7, 0.14, 1.2),
          makeBox(-0.58, 0.05, -0.2, 0.18, 1.1, 0.95),
          makeBox(0.58, 0.05, -0.2, 0.18, 1.1, 0.95),
          makeBox(0, 0.35, -0.55, 1.4, 0.16, 0.22),
        ]);
      case "clip":
        return mergeParts([
          makeBox(0, 0.35, 0, 1.5, 0.22, 0.52),
          makeBox(0, -0.35, 0, 1.5, 0.22, 0.52),
          makeBox(-0.72, 0, 0, 0.22, 0.92, 0.52),
          makeBox(0.55, 0, 0, 0.18, 0.55, 0.45),
        ]);
      case "hinge":
        return mergeParts([
          makeBox(0, -0.28, 0, 1.65, 0.38, 1.15),
          makeBox(0, 0.32, -0.1, 1.65, 0.26, 1.05),
          makeBox(0, 0.04, -0.62, 1.45, 0.36, 0.18),
        ]);
      case "valve":
        return mergeParts([
          makePrismRing(12, 0.22, 0.55, 0.9, 0, 6),
          makeBox(0, 0, 0, 1.85, 0.34, 0.34),
          makeBox(0, 0.55, 0, 0.95, 0.18, 0.25),
        ]);
      default:
        return makeBox(0, 0, 0, 1.2, 1.2, 1.2);
    }
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function createViewer(canvas, options = {}) {
    const ctx = canvas.getContext("2d");
    let mesh = buildMesh(options.mesh || "gear");
    let accent = hexToRgb(options.accent || "#52525b");
    let wireframe = Boolean(options.wireframe);
    let rx = options.rx ?? 0.45;
    let ry = options.ry ?? 0.6;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let animId = null;

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle floor grid for light canvas
      ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
      ctx.lineWidth = 1;
      for (let gx = -4; gx <= 4; gx++) {
        const p1 = rotatePoint([gx * 0.45, -1.05, -1.8], rx, ry);
        const p2 = rotatePoint([gx * 0.45, -1.05, 1.8], rx, ry);
        const scale1 = 155 / (4.4 + p1[2]);
        const scale2 = 155 / (4.4 + p2[2]);
        ctx.beginPath();
        ctx.moveTo(w / 2 + p1[0] * scale1 * 2.2, h / 2 - p1[1] * scale1 * 2.2);
        ctx.lineTo(w / 2 + p2[0] * scale2 * 2.2, h / 2 - p2[1] * scale2 * 2.2);
        ctx.stroke();
      }

      const rotated = mesh.verts.map((v) => rotatePoint(v, rx, ry));
      const scaleFactor = Math.min(w, h) * 0.62;
      const projected = rotated.map((v) => {
        const depth = 4.2 + v[2];
        const f = scaleFactor / depth;
        return [w / 2 + v[0] * f, h / 2 - v[1] * f, v[2]];
      });

      const facesToDraw = mesh.faces
        .map((face) => {
          const pts = face.map((idx) => rotated[idx]);
          // Normal via cross product
          const ax = pts[1][0] - pts[0][0];
          const ay = pts[1][1] - pts[0][1];
          const az = pts[1][2] - pts[0][2];
          const bx = pts[2][0] - pts[0][0];
          const by = pts[2][1] - pts[0][1];
          const bz = pts[2][2] - pts[0][2];
          const nx = ay * bz - az * by;
          const ny = az * bx - ax * bz;
          const nz = ax * by - ay * bx;
          const len = Math.hypot(nx, ny, nz) || 1;
          const light = Math.max(0.22, (nx * -0.35 + ny * 0.72 + nz * 0.6) / len);
          const avgZ = pts.reduce((acc, p) => acc + p[2], 0) / pts.length;
          return { face, avgZ, light };
        })
        .sort((a, b) => b.avgZ - a.avgZ);

      for (const item of facesToDraw) {
        const pts2d = item.face.map((idx) => projected[idx]);
        ctx.beginPath();
        ctx.moveTo(pts2d[0][0], pts2d[0][1]);
        for (let i = 1; i < pts2d.length; i++) {
          ctx.lineTo(pts2d[i][0], pts2d[i][1]);
        }
        ctx.closePath();

        if (!wireframe) {
          const r = Math.min(255, Math.round(accent[0] * item.light + 68));
          const g = Math.min(255, Math.round(accent[1] * item.light + 72));
          const b = Math.min(255, Math.round(accent[2] * item.light + 78));
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fill();
          ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgb(${accent[0]}, ${accent[1]}, ${accent[2]})`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
    }

    function tick() {
      if (!dragging && options.autoRotate !== false) {
        ry += 0.008;
      }
      draw();
      animId = requestAnimationFrame(tick);
    }

    if (options.interactive !== false) {
      canvas.addEventListener("pointerdown", (e) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        ry += dx * 0.012;
        rx = Math.max(-1.25, Math.min(1.25, rx + dy * 0.012));
      });
      const stopDrag = () => {
        dragging = false;
      };
      canvas.addEventListener("pointerup", stopDrag);
      canvas.addEventListener("pointercancel", stopDrag);
    }

    if (options.staticRender) {
      draw();
    } else {
      tick();
    }

    return {
      setMesh(kind, newAccent) {
        mesh = buildMesh(kind);
        if (newAccent) accent = hexToRgb(newAccent);
        draw();
      },
      setWireframe(flag) {
        wireframe = Boolean(flag);
        draw();
      },
      destroy() {
        if (animId) cancelAnimationFrame(animId);
      },
    };
  }

  window.MeshViewer3D = { createViewer };
})();
