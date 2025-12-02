
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';

import './WeightSlider';
import type { WeightSlider } from './WeightSlider';

import type { MidiDispatcher } from '../utils/MidiDispatcher';
import type { Prompt, ControlChange } from '../types';

/** A single prompt input associated with a MIDI CC. */
@customElement('prompt-controller')
export class PromptController extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      margin-bottom: 10px;
      font-family: 'Google Sans', sans-serif;
    }

    .track-card {
      background: rgba(30, 30, 35, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      gap: 20px;
      transition: background 0.2s;
    }

    .track-card:hover {
      background: rgba(30, 30, 35, 0.8);
      border-color: rgba(255, 255, 255, 0.2);
    }

    .color-pill {
      width: 6px;
      height: 32px;
      border-radius: 4px;
      box-shadow: 0 0 10px var(--pill-color);
      background-color: var(--pill-color);
      flex-shrink: 0;
    }

    .input-section {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 120px;
    }

    #text {
      display: block;
      font-size: 1.1rem;
      font-weight: 600;
      color: #fff;
      border: none;
      border-bottom: 2px solid rgba(255, 255, 255, 0.2);
      outline: none;
      padding-bottom: 4px;
      white-space: pre;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: border-color 0.2s;
    }
    
    #text:focus {
      border-color: rgba(255, 255, 255, 0.6);
    }

    .status-text {
      font-size: 0.7rem;
      color: #666;
      margin-top: 4px;
      font-weight: 600;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      opacity: 0; /* Hidden by default for now */
    }

    .controls-section {
      flex: 2;
      display: flex;
      align-items: center;
      gap: 15px;
    }

    .slider-label {
      font-size: 0.7rem;
      color: #5f6368;
      font-weight: 700;
      white-space: nowrap;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    weight-slider {
      flex: 1;
    }

    .percent-value {
      font-family: 'Roboto Mono', monospace;
      color: #ccff00; /* Neon yellow-green */
      font-weight: 700;
      font-size: 0.9rem;
      min-width: 45px;
      text-align: right;
    }

    .actions-section {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-left: 10px;
      color: #5f6368;
    }

    .icon-btn {
      width: 20px;
      height: 20px;
      cursor: pointer;
      fill: currentColor;
      transition: color 0.2s;
    }

    .icon-btn:hover {
      color: #fff;
    }
    
    .icon-btn.mute-active {
      color: #ff4444;
    }
    
    .icon-btn.solo-active {
      color: #ffdd28;
    }

    .icon-btn.delete:hover {
      color: #ff4444;
    }

    /* States */
    :host([filtered]) #text {
      text-decoration: line-through;
      color: #da2000;
    }
    
    :host([filtered]) .track-card {
      opacity: 0.6;
    }

    /* MIDI Learn Overlay */
    .midi-overlay {
      display: none;
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.8);
      border-radius: 12px;
      color: orange;
      font-weight: bold;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 100;
    }
    :host(.learn-mode) .midi-overlay {
      display: flex;
    }

    @media only screen and (max-width: 700px) {
      .track-card {
        flex-wrap: wrap;
        gap: 10px;
      }
      .controls-section {
        min-width: 100%;
        order: 3;
      }
      .actions-section {
        margin-left: auto;
      }
    }
  `;

  @property({ type: String }) promptId = '';
  @property({ type: String }) text = '';
  @property({ type: Number }) weight = 0;
  @property({ type: String }) color = '';
  @property({ type: Boolean, reflect: true }) filtered = false;

  @property({ type: Boolean }) muted = false;
  @property({ type: Boolean }) solo = false;

  @property({ type: Number }) cc = 0;
  @property({ type: Number }) channel = 0;

  @property({ type: Boolean }) learnMode = false;
  @property({ type: Boolean }) showCC = false;

  @query('weight-slider') private weightInput!: WeightSlider;
  @query('#text') private textInput!: HTMLInputElement;

  @property({ type: Object })
  midiDispatcher: MidiDispatcher | null = null;

  @property({ type: Number }) audioLevel = 0;

  private lastValidText!: string;

  connectedCallback() {
    super.connectedCallback();
    this.midiDispatcher?.addEventListener('cc-message', (e: Event) => {
      const customEvent = e as CustomEvent<ControlChange>;
      const { channel, cc, value } = customEvent.detail;
      if (this.learnMode) {
        this.cc = cc;
        this.channel = channel;
        this.learnMode = false;
        this.dispatchPromptChange();
        (this as any).requestUpdate();
      } else if (cc === this.cc) {
        this.weight = (value / 127) * 2;
        this.dispatchPromptChange();
      }
    });
  }

  firstUpdated() {
    this.textInput.setAttribute('contenteditable', 'plaintext-only');
    this.textInput.textContent = this.text;
    this.lastValidText = this.text;
  }

  update(changedProperties: Map<string, unknown>) {
    if (changedProperties.has('showCC') && !this.showCC) {
      this.learnMode = false;
    }
    if (changedProperties.has('text') && this.textInput) {
      this.textInput.textContent = this.text;
    }
    super.update(changedProperties);
  }

  private dispatchPromptChange() {
    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent<Prompt>('prompt-changed', {
        detail: {
          promptId: this.promptId,
          text: this.text,
          weight: this.weight,
          cc: this.cc,
          color: this.color,
          muted: this.muted,
          solo: this.solo,
        },
      }),
    );
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      this.textInput.blur();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      this.resetText();
      this.textInput.blur();
    }
  }

  private resetText() {
    this.text = this.lastValidText;
    this.textInput.textContent = this.lastValidText;
  }

  private async updateText() {
    const newText = this.textInput.textContent?.trim();
    if (!newText) {
      this.resetText();
    } else {
      this.text = newText;
      this.lastValidText = newText;
    }
    this.dispatchPromptChange();
    this.textInput.scrollLeft = 0;
  }

  private onFocus() {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(this.textInput);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  private updateWeight() {
    this.weight = this.weightInput.value;
    this.dispatchPromptChange();
  }

  private toggleLearnMode() {
    if (this.showCC) {
      this.learnMode = !this.learnMode;
      (this as any).requestUpdate();
    }
  }
  
  private renderMidiOverlay() {
    if (!this.learnMode && !this.showCC) return null;
    return html`
      <div class="midi-overlay" @click=${this.toggleLearnMode}>
        ${this.learnMode ? 'Waiting for MIDI...' : `MIDI CC: ${this.cc}`}
      </div>
    `;
  }

  private toggleMute() {
    this.muted = !this.muted;
    this.dispatchPromptChange();
  }

  private toggleSolo() {
    this.solo = !this.solo;
    this.dispatchPromptChange();
  }

  private deletePrompt() {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('delete-prompt', {
      detail: { promptId: this.promptId }
    }));
  }

  render() {
    // Weight 0-2 converted to percentage 0-100%
    const percentage = Math.round((this.weight / 2) * 100);
    
    // Use cyan for slider thumb unless specific logic requires otherwise, 
    // but the pill uses the prompt color.
    // To match screenshot exactly, slider is cyan/blue.
    const sliderColor = '#2af6de'; 

    return html`
      <div class="track-card ${this.learnMode ? 'learn-mode' : ''}" @click=${() => this.showCC && this.toggleLearnMode()}>
        ${this.renderMidiOverlay()}
        
        <div class="color-pill" style="--pill-color: ${this.color}"></div>
        
        <div class="input-section">
          <span
            id="text"
            spellcheck="false"
            @focus=${this.onFocus}
            @keydown=${this.onKeyDown}
            @blur=${this.updateText}></span>
          <div class="status-text">${this.filtered ? 'FILTERED' : ''}</div>
        </div>

        <div class="controls-section">
          <div class="slider-label">Style Intensity</div>
          <weight-slider
            value=${this.weight}
            color=${sliderColor}
            @input=${this.updateWeight}></weight-slider>
          <div class="percent-value">${percentage}%</div>
        </div>

        <div class="actions-section">
          <!-- Speaker Icon (Volume/Mute) -->
          <svg class="icon-btn ${this.muted ? 'mute-active' : ''}" @click=${this.toggleMute} viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          
          <!-- Headphone Icon (Solo) -->
          <svg class="icon-btn ${this.solo ? 'solo-active' : ''}" @click=${this.toggleSolo} viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-9 9v7c0 1.1.9 2 2 2h4v-8H5v-1c0-3.87 3.13-7 7-7s7 3.13 7 7v1h-4v8h4c1.1 0 2-.9 2-2v-7a9 9 0 0 0-9-9z"/></svg>
          
          <!-- Trash Icon -->
          <svg class="icon-btn delete" @click=${this.deletePrompt} viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'prompt-controller': PromptController;
  }
}