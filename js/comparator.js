/**
 * SignalComparator
 * Handles interactive split-screen comparing analog continuous signals and digital quantized grids.
 */
export class SignalComparator {
  constructor(comparatorEl, digitalLayerEl, dividerEl) {
    this.comparator = comparatorEl;
    this.digitalLayer = digitalLayerEl;
    this.analogLayer = this.comparator.querySelector(".layer.analog");
    this.divider = dividerEl;

    this.updateFromClientX = this.updateFromClientX.bind(this);
    this.reset = this.reset.bind(this);

    this.init();
  }

  init() {
    this.comparator.addEventListener("mousemove", (e) =>
      this.updateFromClientX(e.clientX),
    );
    this.comparator.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches[0]) this.updateFromClientX(e.touches[0].clientX);
        e.preventDefault();
      },
      {passive: false},
    );
    this.comparator.addEventListener("mouseleave", this.reset);
    this.setReveal(35);
  }

  setReveal(pct) {
    pct = Math.max(0, Math.min(100, pct));
    this.digitalLayer.style.clipPath =
      "polygon(0 0, " + pct + "% 0, " + pct + "% 100%, 0 100%)";
    this.divider.style.left = pct + "%";
    if (this.analogLayer) {
      // Clip analog to the right side so only one label is visible at a time
      this.analogLayer.style.clipPath =
        "polygon(" + pct + "% 0, 100% 0, 100% 100%, " + pct + "% 100%)";
    }
  }

  updateFromClientX(clientX) {
    const rect = this.comparator.getBoundingClientRect();
    this.setReveal(((clientX - rect.left) / rect.width) * 100);
  }

  reset() {
    this.setReveal(35);
  }
}
