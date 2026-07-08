import { PixelGridEngine } from './engine.js';
import { PanoramaWall } from './panorama.js';
import { SignalComparator } from './comparator.js';

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const canvas = document.getElementById('pixelCanvas');
  const screenEl = document.getElementById('screenEl');
  
  const gridReadout = document.getElementById('gridReadout');
  const resReadout = document.getElementById('resReadout');
  const cellReadout = document.getElementById('cellReadout');
  const fpsReadout = document.getElementById('fpsReadout');
  const clockReadout = document.getElementById('clockReadout');
  const liveDot = document.getElementById('liveDot');
  const permOverlay = document.getElementById('permOverlay');
  const permSub = document.getElementById('permSub');

  const modeReadout = document.getElementById('modeReadout');
  const gridSlider = document.getElementById('gridSlider');
  const gridDensityReadout = document.getElementById('gridDensityReadout');

  const enableCamBtn = document.getElementById('enableCam');
  const navEnableBtn = document.getElementById('navEnable');
  const retryCamBtn = document.getElementById('retryCam');
  const testPatternBtn = document.getElementById('testPatternBtn');

  const panoramaSection = document.getElementById('panorama');
  const panoramaStage = document.getElementById('panoramaStage');
  const panoramaTrack = document.getElementById('panoramaTrack');

  const comparator = document.getElementById('comparator');
  const digitalLayer = document.getElementById('digitalLayer');
  const divider = document.getElementById('divider');

  // --- Instantiations ---
  
  // 1. Pixel Grid Engine
  const engine = new PixelGridEngine(canvas, screenEl, {
    onResize: ({ cols, rows, width, height, cellSize }) => {
      gridReadout.textContent = `${cols}×${rows}`;
      resReadout.textContent = `RES ${Math.round(width)}×${Math.round(height)}`;
      cellReadout.textContent = `CELL ${cellSize}px`;
    },
    onFpsUpdate: (fps) => {
      fpsReadout.textContent = fps;
    },
    onCameraStatusChange: (active, errorMsg) => {
      if (active) {
        permOverlay.style.display = 'none';
        liveDot.classList.add('active');
      } else {
        permOverlay.style.display = 'flex';
        liveDot.classList.remove('active');
        if (errorMsg) {
          permSub.textContent = errorMsg;
        }
      }
    }
  });
  engine.start();

  // 2. Panorama Reel Wall
  const panoramaWall = new PanoramaWall(panoramaSection, panoramaStage, panoramaTrack, testPatternBtn);

  // 3. Signal Comparator Slider
  new SignalComparator(comparator, digitalLayer, divider);

  // --- Events Wiring ---

  // Camera activation triggers
  const activateCamera = async () => {
    try {
      await engine.enableCamera();
    } catch (err) {
      console.warn('Camera activation failed:', err);
    }
  };

  enableCamBtn.addEventListener('click', activateCamera);
  navEnableBtn.addEventListener('click', activateCamera);
  retryCamBtn.addEventListener('click', activateCamera);

  // Test pattern / panorama view toggle
  testPatternBtn.addEventListener('click', () => {
    engine.disableCamera();
    panoramaWall.toggle();
  });

  // Grid density slider control
  const densityLabel = (px) => {
    if (px <= 8) return 'FINE';
    if (px <= 13) return 'MEDIUM';
    if (px <= 19) return 'COARSE';
    return 'CHUNKY';
  };

  gridSlider.addEventListener('input', () => {
    const val = parseInt(gridSlider.value, 10);
    gridDensityReadout.textContent = `${densityLabel(val)} · ${val}px`;
    engine.setCellSize(val);
  });

  // Channel rendering mode selection
  document.querySelectorAll('.channel-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.channel-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      engine.setMode(mode);
      modeReadout.textContent = btn.textContent.replace(/^CH\.\d+\s*/, '').trim();
    });
  });

  // --- HUD Clock Refresh Cycle ---
  const padZero = (n) => String(n).padStart(2, '0');
  setInterval(() => {
    const d = new Date();
    clockReadout.textContent = `${padZero(d.getHours())}:${padZero(d.getMinutes())}:${padZero(d.getSeconds())}`;
  }, 1000);

  // --- Scroll Reveal Animations ---
  const revealEls = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el => observer.observe(el));
});
