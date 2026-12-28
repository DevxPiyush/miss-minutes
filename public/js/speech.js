import { $, state, bubble, reduced, holo } from './state.js';
import { mouthShape } from './character.js';
export { cancelVoice, showDialog, talk };
let visemeTimer,
  speechToken = 0,
  fallbackTimer,
  activeUtterance,
  writingTimer,
  writtenCount = 0;
function stopVoice() {
  state.speaking = false;
  clearInterval(visemeTimer);
  clearTimeout(fallbackTimer);
  mouthShape(state.expression);
}
function cancelVoice() {
  speechToken++;
  clearInterval(writingTimer);
  bubble.classList.remove('typing');
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  activeUtterance = null;
  stopVoice();
}
function showDialog(text) {
  bubble.parentElement.classList?.toggle('extended', text.length > 24);
  bubble.classList.remove('waiting', 'typing');
  bubble.textContent = text;
  $('accessibleReply').textContent = text;
}
function finishWriting(text, token) {
  if (token !== speechToken) return;
  clearInterval(writingTimer);
  writtenCount = text.length;
  bubble.textContent = text;
  bubble.classList.remove('typing');
}
function revealTo(text, count, token) {
  if (token !== speechToken) return;
  const next = Math.min(text.length, Math.max(writtenCount, count));
  // Avoid ending a partial string on a high surrogate (emoji).
  writtenCount =
    next < text.length && /[\uD800-\uDBFF]/.test(text[next - 1] || '')
      ? next + 1
      : next;
  bubble.textContent = text.slice(0, writtenCount);
  if (writtenCount >= text.length) finishWriting(text, token);
}
function startWriting(text, token, spoken) {
  bubble.parentElement.classList?.toggle('extended', text.length > 24);
  clearInterval(writingTimer);
  writtenCount = 0;
  bubble.classList.remove('waiting');
  $('accessibleReply').textContent = text;
  if (reduced.matches) {
    finishWriting(text, token);
    return;
  }
  bubble.textContent = '';
  bubble.classList.add('typing');
  const interval = spoken ? 65 : 40;
  const step = spoken
    ? Math.max(1, Math.ceil(text.length / 1750))
    : Math.max(3, Math.ceil(text.length / 135));
  revealTo(text, Math.min(2, text.length), token);
  writingTimer = setInterval(
    () => revealTo(text, writtenCount + step, token),
    interval,
  );
}
function startVisemes(text, token) {
  if (token !== speechToken) return;
  state.speaking = true;
  clearInterval(visemeTimer);
  let i = 0;
  const seq = text.toLowerCase().replace(/[^a-z ]/g, '');
  const tick = () => {
    if (token !== speechToken) return;
    const ch = seq[i++ % Math.max(1, seq.length)] || ' ';
    mouthShape(
      /[ou]/.test(ch)
        ? 'o'
        : /[aeiy]/.test(ch)
          ? 'a'
          : /[mbp ]/.test(ch)
            ? 'm'
            : 'e',
    );
  };
  tick();
  visemeTimer = setInterval(tick, 105);
}
function talk(text) {
  cancelVoice();
  state.lastReply = text;
  const token = speechToken;
  const canSpeak =
    state.voiceEnabled &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;
  startWriting(text, token, canSpeak);
  if (!canSpeak) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    activeUtterance = u;
    u.lang = 'en-US';
    u.rate = ['sad', 'concerned', 'bored'].includes(state.expression)
      ? 0.88
      : state.expression === 'excited'
        ? 1.08
        : 0.99;
    u.pitch = ['sad', 'concerned', 'sinister'].includes(state.expression)
      ? 0.94
      : state.expression === 'excited' || state.expression === 'surprised'
        ? 1.19
        : 1.09;
    const voices = speechSynthesis.getVoices();
    const v =
      voices.find(
        (v) =>
          /^en[-_]US/i.test(v.lang) &&
          /Samantha|Zira|Jenny|Aria|Female|Google US English/i.test(v.name),
      ) || voices.find((v) => /^en[-_]US/i.test(v.lang));
    if (v) u.voice = v;
    u.onstart = () => {
      if (token !== speechToken) return;
      clearTimeout(fallbackTimer);
      startVisemes(text, token);
      fallbackTimer = setTimeout(
        () => {
          if (token === speechToken) {
            finishWriting(text, token);
            stopVoice();
          }
        },
        Math.min(150000, text.length * 115 + 5000),
      );
    };
    u.onboundary = (e) => {
      if (token !== speechToken) return;
      if (e.name === 'word') {
        const wordLength =
          e.charLength ||
          /^[^\s]+/.exec(text.slice(e.charIndex))?.[0].length ||
          1;
        revealTo(text, e.charIndex + wordLength, token);
        const c = text[e.charIndex]?.toLowerCase();
        mouthShape(/[ou]/.test(c) ? 'o' : /[aeiy]/.test(c) ? 'a' : 'e');
      }
    };
    u.onend = () => {
      if (token === speechToken) {
        activeUtterance = null;
        finishWriting(text, token);
        stopVoice();
      }
    };
    u.onerror = () => {
      if (token === speechToken) {
        activeUtterance = null;
        finishWriting(text, token);
        stopVoice();
        $('modeLabel').textContent = 'Groq · voice unavailable, text shown';
      }
    };
    speechSynthesis.speak(u);
    // A few browsers do not emit speech events when playback is blocked.
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(() => {
      if (token !== speechToken || state.speaking) return;
      speechSynthesis.cancel();
      activeUtterance = null;
      finishWriting(text, token);
      stopVoice();
      $('modeLabel').textContent = 'Groq · voice unavailable, text shown';
    }, 1800);
  } catch {
    finishWriting(text, token);
    stopVoice();
    $('modeLabel').textContent = 'Groq · voice unavailable, text shown';
  }
}
