(function () {
  const host = document.getElementById('ribbonBg');
  if (!host) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Soft pastel tints inspired by Apple product pages & the 1:48 lavender ribbon
  const PASTEL_COLORS = [
    '#E5D4F0', // Pastel lavender (1:48 reference tone)
    '#D8E8FC', // Soft sky blue
    '#FCE1EC', // Soft rose blush
    '#D7F3E5', // Soft mint green
    '#FBE9D4', // Soft warm peach
    '#E0E4FA'  // Soft periwinkle
  ];

  // Sweeping open spline trajectories (enter off-edge, form wide smooth loops, exit off-edge)
  const CURVE_PATHS = [
    'M -90 940 C 80 510, 210 110, 345 -45 C 485 -195, 625 255, 795 480 C 965 705, 1225 565, 1210 265 C 1198 40, 1315 -80, 1490 -115',
    'M 1530 130 C 1270 35, 1065 315, 865 385 C 660 455, 575 180, 355 225 C 155 265, 75 565, -110 850',
    'M -120 350 C 125 140, 345 625, 585 585 C 825 545, 865 180, 1105 220 C 1305 255, 1365 565, 1540 690',
    'M 175 975 C 255 660, 480 420, 720 465 C 960 510, 1045 765, 1265 680 C 1425 618, 1485 335, 1545 110'
  ];

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ribbon-svg');
  svg.setAttribute('viewBox', '0 0 1440 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('aria-hidden', 'true');

  const pathEl = document.createElementNS(SVG_NS, 'path');
  pathEl.setAttribute('fill', 'none');
  pathEl.setAttribute('stroke-width', '26');
  pathEl.setAttribute('stroke-linecap', 'round');
  pathEl.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(pathEl);
  host.appendChild(svg);

  let pathIndex = 0;
  let colorIndex = 0;
  let totalLen = 0;
  let segLen = 0;

  function loadCurve(pIdx, cIdx) {
    pathEl.setAttribute('d', CURVE_PATHS[pIdx % CURVE_PATHS.length]);
    pathEl.setAttribute('stroke', PASTEL_COLORS[cIdx % PASTEL_COLORS.length]);
    totalLen = pathEl.getTotalLength();
    segLen = Math.round(totalLen * 0.44);
    pathEl.setAttribute('stroke-dasharray', `${segLen} ${Math.ceil(totalLen + segLen + 240)}`);
  }

  loadCurve(pathIndex, colorIndex);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduceMotion) {
    pathEl.setAttribute('stroke-dashoffset', String((segLen - totalLen) * 0.5));
    return;
  }

  // Start first line partially across the viewport so it is immediately visible on load
  const SWEEP_MS = 6400;
  const GAP_MS = 450;
  let phase = 'sweep';
  let elapsed = SWEEP_MS * 0.34;
  let lastTime = performance.now();
  let paused = document.visibilityState !== 'visible';

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function tick(now) {
    if (!paused) {
      const dt = Math.min(now - lastTime, 64);
      elapsed += dt;

      if (phase === 'sweep') {
        const raw = Math.min(1, elapsed / SWEEP_MS);
        const eased = easeInOutSine(raw);
        const offset = segLen - eased * (totalLen + segLen);
        pathEl.setAttribute('stroke-dashoffset', offset.toFixed(2));

        if (raw >= 1) {
          phase = 'gap';
          elapsed = 0;
        }
      } else if (elapsed >= GAP_MS) {
        pathIndex = (pathIndex + 1) % CURVE_PATHS.length;
        colorIndex = (colorIndex + 1) % PASTEL_COLORS.length;
        loadCurve(pathIndex, colorIndex);
        pathEl.setAttribute('stroke-dashoffset', String(segLen));
        phase = 'sweep';
        elapsed = 0;
      }
    }
    lastTime = now;
    requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', () => {
    paused = document.visibilityState !== 'visible';
    lastTime = performance.now();
  });

  requestAnimationFrame(tick);
})();
