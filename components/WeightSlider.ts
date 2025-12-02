
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';

/** A horizontal slider for adjusting prompt weight. */
@customElement('weight-slider')
export class WeightSlider extends LitElement {
  static styles = css`
    :host {
      display: block;
      position: relative;
      width: 100%;
      height: 24px;
      cursor: pointer;
      touch-action: none;
      --thumb-size: 16px;
    }
    
    .hitbox {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 10;
    }

    .track {
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: 4px;
      background: rgba(255, 255, 255, 0.1);
      transform: translateY(-50%);
      border-radius: 4px;
      pointer-events: none;
      overflow: hidden;
    }

    .progress {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      background: var(--slider-color, #2af6de);
      opacity: 0.3;
      border-radius: 4px;
    }

    .thumb {
      position: absolute;
      top: 50%;
      width: var(--thumb-size);
      height: var(--thumb-size);
      background: var(--slider-color, #2af6de);
      border-radius: 50%;
      transform: translate(-50%, -50%);
      box-shadow: 0 0 10px var(--slider-color, #2af6de);
      pointer-events: none;
      z-index: 2;
      transition: transform 0.1s;
    }

    :host(:hover) .thumb {
      transform: translate(-50%, -50%) scale(1.2);
    }
  `;

  @property({ type: Number }) value = 0;
  @property({ type: String }) color = '#2af6de';

  private dragStartPos = 0;
  private dragStartValue = 0;

  constructor() {
    super();
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
  }

  private handlePointerDown(e: PointerEvent) {
    e.preventDefault();
    this.dragStartPos = e.clientX;
    this.dragStartValue = this.value;
    document.body.classList.add('dragging');
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove(e: PointerEvent) {
    const delta = e.clientX - this.dragStartPos;
    // Map pixels to value. E.g. 200px drag = full range (0 to 2)
    const sensitivity = 0.01; 
    let newValue = this.dragStartValue + delta * sensitivity;
    newValue = Math.max(0, Math.min(2, newValue));
    
    if (newValue !== this.value) {
      this.value = newValue;
      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent<number>('input', { detail: this.value }));
    }
  }

  private handlePointerUp() {
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    document.body.classList.remove('dragging');
  }

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = -e.deltaY;
    let newValue = this.value + delta * 0.002;
    newValue = Math.max(0, Math.min(2, newValue));
    
    if (newValue !== this.value) {
      this.value = newValue;
      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent<number>('input', { detail: this.value }));
    }
  }

  render() {
    // Value range 0..2 mapped to 0..100%
    const pct = Math.min(100, Math.max(0, (this.value / 2) * 100));
    
    const thumbStyle = styleMap({
      left: `${pct}%`,
      '--slider-color': this.color,
    });
    
    const progressStyle = styleMap({
      width: `${pct}%`,
      '--slider-color': this.color,
    });

    return html`
      <div class="hitbox" @pointerdown=${this.handlePointerDown} @wheel=${this.handleWheel}></div>
      <div class="track">
        <div class="progress" style=${progressStyle}></div>
      </div>
      <div class="thumb" style=${thumbStyle}></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'weight-slider': WeightSlider;
  }
}
