
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';

import './PromptController';
import './PlayPauseButton';
import type { PlaybackState, Prompt } from '../types';
import { MidiDispatcher } from '../utils/MidiDispatcher';

/** The grid of prompt inputs. */
@customElement('prompt-dj-midi')
export class PromptDjMidi extends LitElement {
  static styles = css`
    :host {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      box-sizing: border-box;
      position: relative;
      background: #09090b; /* Very dark background */
    }
    #background {
      position: absolute;
      height: 100%;
      width: 100%;
      z-index: -1;
      /* Subtle radial gradient for depth, but mostly dark */
      background: radial-gradient(circle at 50% 30%, #1a1a20 0%, #050507 100%);
    }
    #list {
      width: 90vw;
      height: 80vh;
      max-width: 900px;
      display: flex;
      flex-direction: column;
      gap: 0;
      margin-top: 60px;
      overflow-y: auto;
      scrollbar-width: thin;
      padding-right: 10px;
      padding-bottom: 50px;
    }
    play-pause-button {
      position: fixed;
      bottom: 20px;
      right: 20px;
      width: 15vmin;
      max-width: 100px;
      z-index: 10;
    }
    #buttons {
      position: absolute;
      top: 0;
      left: 0;
      padding: 15px;
      display: flex;
      gap: 10px;
      z-index: 10;
    }
    button {
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      color: #aaa;
      background: rgba(255, 255, 255, 0.05);
      -webkit-font-smoothing: antialiased;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      user-select: none;
      padding: 6px 12px;
      transition: all 0.2s;
    }
    button:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }
    button.active {
      background-color: #fff;
      color: #000;
      border-color: #fff;
    }
    select {
      font: inherit;
      padding: 6px;
      background: #222;
      color: #fff;
      border-radius: 6px;
      border: 1px solid #444;
      outline: none;
      cursor: pointer;
    }
  `;

  private prompts: Map<string, Prompt> = new Map();
  private midiDispatcher: MidiDispatcher;

  @property({ type: Boolean }) private showMidi = false;
  @property({ type: String }) public playbackState: PlaybackState = 'stopped';
  @state() public audioLevel = 0;
  @state() private midiInputIds: string[] = [];
  @state() private activeMidiInputId: string | null = null;

  @property({ type: Object })
  private filteredPrompts = new Set<string>();

  constructor() {
    super();
    this.midiDispatcher = new MidiDispatcher();
  }

  public setPrompts(prompts: Map<string, Prompt>) {
    this.prompts = prompts;
    (this as any).requestUpdate();
  }

  private handlePromptChanged(e: CustomEvent<Prompt>) {
    const { promptId, text, weight, cc, muted, solo } = e.detail;
    const prompt = this.prompts.get(promptId);

    if (!prompt) {
      console.error('prompt not found', promptId);
      return;
    }

    prompt.text = text;
    prompt.weight = weight;
    prompt.cc = cc;
    prompt.muted = muted;
    prompt.solo = solo;

    const newPrompts = new Map(this.prompts);
    newPrompts.set(promptId, prompt);

    this.prompts = newPrompts;
    (this as any).requestUpdate();

    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('prompts-changed', { detail: this.prompts }),
    );
  }

  private handleDeletePrompt(e: CustomEvent) {
    const { promptId } = e.detail;
    const newPrompts = new Map(this.prompts);
    newPrompts.delete(promptId);
    
    this.prompts = newPrompts;
    (this as any).requestUpdate();

    (this as unknown as HTMLElement).dispatchEvent(
      new CustomEvent('prompts-changed', { detail: this.prompts }),
    );
  }

  private toggleShowMidi() {
    return this.setShowMidi(!this.showMidi);
  }

  public async setShowMidi(show: boolean) {
    this.showMidi = show;
    if (!this.showMidi) return;
    try {
      const inputIds = await this.midiDispatcher.getMidiAccess();
      this.midiInputIds = inputIds;
      this.activeMidiInputId = this.midiDispatcher.activeMidiInputId;
    } catch (e) {
      this.showMidi = false;
      (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('error', {detail: e.message}));
    }
  }

  private handleMidiInputChange(event: Event) {
    const selectElement = event.target as HTMLSelectElement;
    const newMidiId = selectElement.value;
    this.activeMidiInputId = newMidiId;
    this.midiDispatcher.activeMidiInputId = newMidiId;
  }

  private playPause() {
    (this as unknown as HTMLElement).dispatchEvent(new CustomEvent('play-pause'));
  }

  public addFilteredPrompt(prompt: string) {
    this.filteredPrompts = new Set([...this.filteredPrompts, prompt]);
  }

  render() {
    return html`
      <div id="background"></div>
      <div id="buttons">
        <button
          @click=${this.toggleShowMidi}
          class=${this.showMidi ? 'active' : ''}
          >MIDI</button
        >
        <select
          @change=${this.handleMidiInputChange}
          .value=${this.activeMidiInputId || ''}
          style=${this.showMidi ? '' : 'visibility: hidden'}>
          ${this.midiInputIds.length > 0
        ? this.midiInputIds.map(
          (id) =>
            html`<option value=${id}>
                    ${this.midiDispatcher.getDeviceName(id)}
                  </option>`,
        )
        : html`<option value="">No devices found</option>`}
        </select>
      </div>
      <div id="list">${this.renderPrompts()}</div>
      <play-pause-button .playbackState=${this.playbackState} @click=${this.playPause}></play-pause-button>`;
  }

  private renderPrompts() {
    return [...this.prompts.values()].map((prompt) => {
      return html`<prompt-controller
        promptId=${prompt.promptId}
        ?filtered=${this.filteredPrompts.has(prompt.text)}
        cc=${prompt.cc}
        text=${prompt.text}
        weight=${prompt.weight}
        color=${prompt.color}
        ?muted=${prompt.muted ?? false}
        ?solo=${prompt.solo ?? false}
        .midiDispatcher=${this.midiDispatcher}
        .showCC=${this.showMidi}
        audioLevel=${this.audioLevel}
        @prompt-changed=${this.handlePromptChanged}
        @delete-prompt=${this.handleDeletePrompt}>
      </prompt-controller>`;
    });
  }
}