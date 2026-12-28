# Mixx Minutes — Groq-powered holographic companion

A standalone JavaScript project with the animated character, expressive face, both hand poses, holographic effects, and a minimal dialogue interface. Node.js serves the frontend and forwards questions to Groq. The API key never goes to the browser.

## Run locally

1. Install Node.js **22.13 or newer** (Node.js 24 is fine).
2. Open a terminal in the directory containing `package.json`.
3. If you have no `.env` yet, copy `.env.example` to `.env` in that directory.
   - Linux/macOS: `cp .env.example .env`
   - Windows PowerShell: `Copy-Item .env.example .env`
4. Open `.env` and fill in `GROQ_API_KEY` with your own active Groq key. Keep it private; do not put it in HTML or commit it.
5. Start the backend:

```bash
npm start
```

No npm dependencies need to be installed. Open **http://localhost:3000** in Chrome or Edge. Do not open the HTML file with a `file://` URL.

Default model: `openai/gpt-oss-20b`. Change `GROQ_MODEL` in `.env` if you use a different available Groq model that supports JSON mode. Restart the server after changing the environment.

## Deployment

For chat and voice replies, deploy the project root as a Node.js service. Include `index.html`, `package.json`, `server.js`, `src/`, `scripts/`, and `public/`. Use Node 22.13 or newer and start with `npm start`. No build step is required for this mode.

- Set `GROQ_API_KEY` in the host's secret settings. Keep `.env` out of the deployment.
- Set `HOST=0.0.0.0` when the service must listen on the container network. Use the platform-provided `PORT`.
- Route both the website and `/api/*` to the same service. The server serves `index.html` at both `/` and `/index.html`. Use `/api/health` for the health check.
- Restrict access and add rate limits before making the service public.

For a separate static frontend, run `npm run build` and publish `dist/` at the domain root. It contains `index.html`, `css/`, and `js/`. Chat still requires a same-origin proxy for `/api/*` to the Node service. Never publish the project root as a static directory.

## How responses work

- Send a message. The character immediately previews a local tone-based expression while waiting for Groq.
- Groq returns one JSON object with `reply`, `expression`, and `gesture`. The backend validates values against the existing animation set.
- The frontend switches facial expression and gesture, reveals the reply text, and, when voice is enabled, speaks using your browser's speech synthesis. Lip animation is approximate and word-boundaries are used where supported, not phoneme-perfect audio synchronization.
- The speaker icon toggles voice + written replies versus text-only replies.
- The settings icon reports the server's configuration and offers a clear-conversation button.
- History shows up to 30 messages in this tab. Cancel stops waiting for a reply and restores the question if the input is still empty.
- The last 12 chat messages are sent to Groq for conversation context. They are kept in this tab's memory and reset on reload or clear.
- Missing keys, failed API requests, and rate limits produce explicit error messages; they are not silently replaced with pretend AI answers.

## Commands to try

- "I got selected for my MBA!"
- "I am worried about my interview."
- "Explain compound interest in simple words."
- "Clasp your hands while thinking."
- "Show both hands."
- "Can you dance?"

The actual wording and expression are selected by the model and may vary.

## Project files

- `server.js` — HTTP routing and explicit list of public assets.
- `src/http.js` and `src/groq.js` — request parsing, validation and Groq integration.
- `index.html` — page markup and character SVG.
- `public/css/` — hologram and interface styles.
- `public/js/` — chat, shared state, speech and character animation modules.
- `test/frontend.test.js` — browser behavior tests with simulated speech and network calls.
- `.env.example` — configuration template. Your actual `.env` stays private and is not included.
- `test/server.test.js` — API smoke tests using a mocked Groq provider.

Run the test suite with `npm test`.

## Important

This application is designed for local use, bound to 127.0.0.1 by default. If you deploy it on the public Internet, add proper authentication, rate limits, HTTPS, and secure secret management before exposing it. The simulated API tests validate the contract, not a live Groq account or the availability of your chosen model. Browser speech synthesis support and voices vary by device.

Groq API docs: https://console.groq.com/docs/text-chat and https://console.groq.com/docs/api-reference
# miss-minutes
