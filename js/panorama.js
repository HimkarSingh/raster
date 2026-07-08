/**
 * PanoramaWall
 * Manages the 3D cylindrical panorama wall of video reels, drag controls, and physics.
 */
export class PanoramaWall {
  constructor(sectionEl, stageEl, trackEl, testPatternBtn) {
    this.sectionEl = sectionEl;
    this.stageEl = stageEl;
    this.trackEl = trackEl;
    this.testPatternBtn = testPatternBtn;
    this.panels = Array.from(trackEl.querySelectorAll('.panorama-panel'));
    this.panelCount = this.panels.length;
    this.angleStep = 360 / this.panelCount;
    this.panelWidth = 190;
    this.radius = Math.round((this.panelWidth / 2) / Math.tan(Math.PI / this.panelCount) * 1.28);

    this.panoramaLoaded = false;
    this.currentAngle = 0;
    this.angleVelocity = 0.045;
    this.isDragging = false;
    this.dragStartX = 0;
    this.dragStartAngle = 0;
    this.lastDragX = 0;
    this.lastDragTime = 0;
    this.dragVelocity = 0;
    this.panoramaHovered = false;
    this.loopId = null;

    this.applyRotation = this.applyRotation.bind(this);
    this.panoramaFrame = this.panoramaFrame.bind(this);
    this.pointerDown = this.pointerDown.bind(this);
    this.pointerMove = this.pointerMove.bind(this);
    this.pointerUp = this.pointerUp.bind(this);

    this.init();
  }

  init() {
    this.panels.forEach((panel, i) => {
      panel.style.transform = 'rotateY(' + (i * this.angleStep) + 'deg) translateZ(' + this.radius + 'px)';
      const vid = panel.querySelector('video');
      vid.addEventListener('error', () => { panel.classList.add('fallback'); });
    });

    // Touch and mouse events
    this.trackEl.addEventListener('mousedown', e => { this.pointerDown(e.clientX); e.preventDefault(); });
    this.boundPointerMove = e => this.pointerMove(e.clientX);
    window.addEventListener('mousemove', this.boundPointerMove);
    window.addEventListener('mouseup', this.pointerUp);
    
    this.trackEl.addEventListener('touchstart', e => { 
      if (e.touches[0]) this.pointerDown(e.touches[0].clientX); 
    }, { passive: true });
    
    this.boundTouchMove = e => { 
      if (this.isDragging && e.touches[0]) this.pointerMove(e.touches[0].clientX); 
    };
    window.addEventListener('touchmove', this.boundTouchMove, { passive: true });
    window.addEventListener('touchend', this.pointerUp);

    this.stageEl.addEventListener('mouseenter', () => { this.panoramaHovered = true; });
    this.stageEl.addEventListener('mouseleave', () => { this.panoramaHovered = false; });

    // Start loop
    this.loopId = requestAnimationFrame(this.panoramaFrame);
  }

  loadPanoramaVideos() {
    if (this.panoramaLoaded) return;
    this.panoramaLoaded = true;
    this.panels.forEach(panel => {
      const vid = panel.querySelector('video');
      vid.src = panel.getAttribute('data-src');
      vid.load();
      vid.play().catch(() => { /* autoplay blocked until interaction, fine */ });
    });
  }

  applyRotation() {
    this.trackEl.style.transform = 'rotateY(' + this.currentAngle + 'deg)';
  }

  panoramaFrame() {
    this.loopId = requestAnimationFrame(this.panoramaFrame);
    if (this.isDragging) return;
    if (Math.abs(this.dragVelocity) > 0.01) {
      this.currentAngle += this.dragVelocity;
      this.dragVelocity *= 0.94;
    } else if (!this.panoramaHovered) {
      this.currentAngle += this.angleVelocity;
    }
    this.applyRotation();
  }

  pointerDown(clientX) {
    this.isDragging = true;
    this.dragVelocity = 0;
    this.dragStartX = clientX;
    this.dragStartAngle = this.currentAngle;
    this.lastDragX = clientX;
    this.lastDragTime = performance.now();
    this.trackEl.classList.add('dragging');
  }

  pointerMove(clientX) {
    if (!this.isDragging) return;
    const deltaTotal = clientX - this.dragStartX;
    this.currentAngle = this.dragStartAngle + deltaTotal * 0.35;
    this.applyRotation();
    const now = performance.now();
    const dt = now - this.lastDragTime;
    if (dt > 0) {
      this.dragVelocity = ((clientX - this.lastDragX) * 0.35) / (dt / 16.7);
    }
    this.lastDragX = clientX;
    this.lastDragTime = now;
  }

  pointerUp() {
    this.isDragging = false;
    this.trackEl.classList.remove('dragging');
  }

  toggle() {
    const opening = !this.sectionEl.classList.contains('open');
    this.sectionEl.classList.toggle('open', opening);
    this.testPatternBtn.textContent = opening ? 'Hide reel wall' : 'View test pattern';

    if (opening) {
      this.loadPanoramaVideos();
      this.sectionEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Play all videos
      this.panels.forEach(panel => {
        const vid = panel.querySelector('video');
        if (vid.readyState >= 1) {
          vid.play().catch(() => {});
        }
      });
    } else {
      this.panels.forEach(panel => {
        const vid = panel.querySelector('video');
        vid.pause();
      });
    }
    return opening;
  }

  destroy() {
    if (this.loopId) {
      cancelAnimationFrame(this.loopId);
    }
    window.removeEventListener('mousemove', this.boundPointerMove);
    window.removeEventListener('mouseup', this.pointerUp);
    window.removeEventListener('touchmove', this.boundTouchMove);
    window.removeEventListener('touchend', this.pointerUp);
  }
}
