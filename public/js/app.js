import {
  $,
  state,
  input,
  send,
  bubble,
  expressions,
  animations,
} from './state.js';
import {
  setExpression,
  setAnimation,
  inferMood,
  gestureForMood,
} from './character.js';
import { cancelVoice, showDialog, talk } from './speech.js';
let pending;
$('cancelBtn').onclick = () => pending?.abort();
$('historyBtn').onclick = () => {
  const list = $('messages');
  list.replaceChildren();
  if (!state.history.length)
    list.textContent = 'Your messages and replies will appear here.';
  for (const entry of state.history) {
    const name = document.createElement('strong'),
      content = document.createElement('p');
    name.textContent = entry.role === 'user' ? 'You' : 'Mixx Minutes';
    content.textContent = entry.content;
    list.append(name, content);
  }
  $('historyDialog').showModal();
  list.scrollTop = list.scrollHeight;
};
function setBusy(busy) {
  state.busy = busy;
  send.disabled = busy;
  send.hidden = busy;
  $('cancelBtn').hidden = !busy;
  $('clearChat').disabled = busy;
}
function updateMode() {
  $('modeLabel').textContent = state.configured
    ? 'Groq AI · ' + (state.voiceEnabled ? 'voice + text' : 'text only')
    : 'Groq not connected · configure .env';
  $('connectionDetails').textContent = state.configured
    ? 'The local server has a Groq API key configured. Model: ' +
      state.model +
      '.'
    : 'The server needs GROQ_API_KEY in its .env file. Copy .env.example to .env, add your key, then restart npm start.';
}
async function refreshConnection() {
  try {
    const response = await fetch('/api/health', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('Backend unavailable');
    const data = await response.json();
    state.configured = Boolean(data.configured);
    state.model = typeof data.model === 'string' ? data.model : '';
    updateMode();
  } catch {
    state.configured = false;
    $('modeLabel').textContent = 'Start the JavaScript backend';
    $('connectionDetails').textContent =
      'Open the app at http://localhost:3000 after running npm start, rather than opening index.html directly.';
  }
}
async function getReply(message, signal) {
  let response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: state.history.slice(-12) }),
      signal,
    });
  } catch {
    if (signal.aborted)
      throw new Error(
        signal.reason.name === 'TimeoutError'
          ? 'The request timed out. Please retry.'
          : 'Request canceled.',
      );
    throw new Error(
      'I could not reach the local backend. Make sure npm start is running, and try again.',
    );
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      'The backend returned an unexpected response. Check the server and try again.',
    );
  }
  if (!response.ok)
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'The AI connection failed. Try again.',
    );
  if (typeof data.reply !== 'string' || !data.reply.trim())
    throw new Error('Groq did not send an answer. Please try again.');
  const expression = expressions.includes(data.expression)
    ? data.expression
    : inferMood(message);
  const gesture = animations.includes(data.gesture) ? data.gesture : null;
  return { reply: data.reply.trim().slice(0, 6000), expression, gesture };
}
$('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || state.busy) return;
  setBusy(true);
  pending = new AbortController();
  const signal = AbortSignal.any([pending.signal, AbortSignal.timeout(35000)]);
  input.value = '';
  cancelVoice();
  setAnimation('float');
  setExpression(inferMood(text));
  bubble.parentElement.classList?.remove('extended');
  bubble.classList.add('waiting');
  bubble.textContent = 'Hmm… let me think.';
  $('accessibleReply').textContent = '';
  try {
    const answer = await getReply(text, signal);
    if (pending.signal.aborted) throw new Error('Request canceled.');
    state.configured = true;
    state.history.push(
      { role: 'user', content: text },
      { role: 'assistant', content: answer.reply },
    );
    if (state.history.length > 30)
      state.history.splice(0, state.history.length - 30);
    setExpression(answer.expression);
    if (answer.gesture) {
      const duration = {
        float: 0,
        walk: 3500,
        wave: 3200,
        dance: 5500,
        hands: 3500,
        clasp: 5500,
      };
      setAnimation(answer.gesture, duration[answer.gesture] || 0);
    } else gestureForMood(answer.expression);
    updateMode();
    talk(answer.reply);
  } catch (error) {
    if (pending.signal.aborted) {
      showDialog('Request canceled.');
      state.lastReply = '';
      if (!input.value) input.value = text;
      return;
    }
    setExpression('concerned');
    setAnimation('clasp', 3000);
    showDialog(error.message || 'My signal was interrupted. Please try again.');
    state.lastReply = '';
    if (!input.value) input.value = text;
    $('modeLabel').textContent = 'Groq connection needs attention';
  } finally {
    pending = null;
    setBusy(false);
    input.focus();
  }
});
function updateVoiceButton() {
  $('voiceBtn').setAttribute('aria-pressed', String(state.voiceEnabled));
  $('voiceBtn').setAttribute(
    'title',
    state.voiceEnabled
      ? 'Voice and text — click for text only'
      : 'Text only — click for voice and text',
  );
  $('voiceBtn').setAttribute(
    'aria-label',
    state.voiceEnabled ? 'Switch to text only' : 'Switch to voice and text',
  );
  $('soundWave').setAttribute(
    'd',
    state.voiceEnabled ? 'M16 9q3 3 0 6m3-9q6 6 0 12' : 'm16 9 5 6m0-6-5 6',
  );
}
$('voiceBtn').addEventListener('click', () => {
  state.voiceEnabled = !state.voiceEnabled;
  try {
    localStorage.setItem('mixx_voice_enabled', String(state.voiceEnabled));
  } catch {}
  updateVoiceButton();
  if (!state.voiceEnabled && !state.busy) {
    cancelVoice();
    if (state.lastReply) showDialog(state.lastReply);
  }
  updateMode();
});
$('settingsBtn').onclick = () => {
  refreshConnection();
  $('backendDialog').showModal();
};
$('closeSettings').onclick = () => $('backendDialog').close();
$('refreshConnection').onclick = refreshConnection;
$('clearChat').onclick = () => {
  if (state.busy) return;
  cancelVoice();
  state.history = [];
  $('messages').replaceChildren();
  state.lastReply = '';
  setExpression('happy');
  setAnimation('float');
  showDialog('A fresh moment! What would you like to talk about?');
  $('backendDialog').close();
};
updateVoiceButton();
setExpression('happy');
setAnimation('float');
refreshConnection();
