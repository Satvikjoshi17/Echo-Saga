import test from 'node:test';
import assert from 'node:assert/strict';
import { audioSynth } from '../src/systems/AudioSynth.js';

test('AudioSynth UI polish cues (playHover, playCardTock) degrade safely without Web Audio', () => {
  const prevMuted = audioSynth.muted;
  audioSynth.setMuted(false);
  assert.doesNotThrow(() => {
    audioSynth.playHover();
    audioSynth.playCardTock();
    audioSynth.play('ui_hover');
    audioSynth.play('card_tock');
  });
  audioSynth.setMuted(true);
  assert.doesNotThrow(() => {
    audioSynth.playHover();
    audioSynth.playCardTock();
  });
  audioSynth.setMuted(prevMuted);
});
