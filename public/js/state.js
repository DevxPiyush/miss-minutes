export const $ = (id) => document.getElementById(id);
export const state = {
  expression: 'happy',
  animation: 'float',
  speaking: false,
  writing: false,
  voiceEnabled: true,
  history: [],
  busy: false,
  configured: false,
  model: '',
  lastReply: '',
};
try {
  state.voiceEnabled = localStorage.getItem('mixx_voice_enabled') !== 'false';
} catch {}
export const holo = $('mixxHolo'),
  bubble = $('speechBubble'),
  input = $('chatInput'),
  send = $('sendBtn');
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const expressions = [
  'happy',
  'curious',
  'angry',
  'confused',
  'suspicious',
  'sinister',
  'bored',
  'excited',
  'surprised',
  'sad',
  'concerned',
  'playful',
];
export const animations = ['float', 'walk', 'wave', 'dance', 'hands', 'clasp'];
