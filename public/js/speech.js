import { $, state, bubble, reduced } from './state.js';
import { accentWord, mouthShape } from './character.js';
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
  state.writing = false;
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
  state.writing = false;
  clearInterval(writingTimer);
  writtenCount = text.length;
  bubble.textContent = text;
  bubble.classList.remove('typing');
}
function revealTo(text, count, token) {
  if (token !== speechToken) return;
  const next = Math.min(text.length, Math.max(writtenCount, count));
  if (state.writing) {
    for (let i = writtenCount; i < next; i++) {
      if (!i || /\s/.test(text[i - 1]))
        accentWord(/^\S+/.exec(text.slice(i))?.[0] || '');
    }
  }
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
  state.writing = !spoken;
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
// Use word boundaries as anchors. Between them, estimate the shape of
// each sound and leave the lips at rest during punctuation.
function startVisemes(text, token, rate) {
  state.speaking = true;
  clearInterval(visemeTimer);
  if (reduced.matches) return () => {};
  let index = 0,
    nextAt = 0,
    boundaryAt = -Infinity;
  function tick() {
    const now = performance.now();
    if (token !== speechToken || now < nextAt) return;
    if (index >= text.length) {
      mouthShape(state.expression);
      nextAt = Infinity;
      return;
    }
    const ch = text[index].toLowerCase();
    if (/\s/.test(ch) && now - boundaryAt < 550) {
      nextAt = boundaryAt + 550;
      mouthShape('m');
      return;
    }
    if (!index || /\s/.test(text[index - 1])) {
      accentWord(/^\S+/.exec(text.slice(index))?.[0] || '');
    }
    const pause = /[.!?…]/.test(ch) ? 290 : /[,;:—]/.test(ch) ? 165 : 0;
    mouthShape(
      pause || /\s/.test(ch)
        ? 'm'
        : /[ou]/.test(ch)
          ? 'o'
          : /[aiy]/.test(ch)
            ? 'a'
            : /[mbp]/.test(ch)
              ? 'm'
              : 'e',
    );
    index++;
    nextAt = now + (pause || (/[aeiou]/.test(ch) ? 86 : 54)) / rate;
  }
  tick();
  visemeTimer = setInterval(tick, 20);
  return (offset) => {
    index = offset;
    nextAt = 0;
    boundaryAt = performance.now();
    tick();
  };
}
function chooseVoice(voices) {
  const english = voices.filter((v) => /^en[-_]/i.test(v.lang));
  const score = (v) =>
    (/natural|neural|premium|enhanced/i.test(v.name) ? 4 : 0) +
    (/Samantha|Zira|Jenny|Aria|Ava|Sonia|Female|Google US English/i.test(v.name)
      ? 5
      : 0) +
    (/^en[-_]US/i.test(v.lang) ? 1 : 0);
  return english.sort((a, b) => score(b) - score(a))[0];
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
    u.rate = ['sad', 'concerned', 'bored', 'sinister', 'suspicious'].includes(state.expression)
      ? 0.86
      : state.expression === 'excited'
        ? 1.08
        : 0.99;
    u.pitch = ['sinister', 'suspicious'].includes(state.expression)
      ? 0.84
      : ['sad', 'concerned'].includes(state.expression)
        ? 0.94
      : state.expression === 'excited' || state.expression === 'surprised'
        ? 1.07
        : 1.01;
    const voice = chooseVoice(speechSynthesis.getVoices());
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    let syncWord;
    u.onstart = () => {
      if (token !== speechToken) return;
      clearTimeout(fallbackTimer);
      syncWord = startVisemes(text, token, u.rate);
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
      if (e.name === 'word' && activeUtterance === u) {
        const wordLength =
          e.charLength ||
          /^[^\s]+/.exec(text.slice(e.charIndex))?.[0].length ||
          1;
        revealTo(text, e.charIndex + wordLength, token);
        syncWord?.(e.charIndex);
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
    // A few browsers do not emit speech events when playback is blocked.
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(() => {
      if (token !== speechToken || state.speaking) return;
      speechSynthesis.cancel();
      activeUtterance = null;
      finishWriting(text, token);
      stopVoice();
      $('modeLabel').textContent = 'Groq · voice unavailable, text shown';
    }, 3500);
    speechSynthesis.speak(u);
  } catch {
    activeUtterance = null;
    finishWriting(text, token);
    stopVoice();
    $('modeLabel').textContent = 'Groq · voice unavailable, text shown';
  }
}
