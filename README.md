# Ars Belli

A free, browser-based historical command simulator. The player is one commander, with limited intelligence, a retinue, and orders delivered by people rather than a god-view RTS cursor. Each battle is independent.

## Play for free

The offline game requires no account, paid API, cloud compute or installation. Play via [GitHub Pages](https://garrett7123.github.io/ars-belli/), or download/clone this repository, open a terminal in its folder, run `python server.py` (or `python3 server.py`), and visit `http://127.0.0.1:8000`. Python 3.9+ is needed for the local server; it uses only the standard library. No dependencies to buy or install with npm. For static play, any ordinary local web server also works.

## First playable release

- Four original, fictional battle types: a medieval keep defence, an early medieval field battle at a ford, an ancient Roman marching column, and a prolonged siege (30, 60, 90 or 120 days). Choose a type explicitly or select a random situation. All player factions are European.
- Terrain rendered as a lightweight directional illustration, with no overhead map. Move with your personal guards by issuing orders; look left/right without moving.
- Scout reports with observation and receipt times; opposing strength is hidden until the exercise ends. Friendly counts are last confirmed, not omniscient.
- Type natural-language orders, including scouting, changing your location, assigning companies, requisitioning, distributing rations, asking for reports, resting, repairs and commissioning improvised arms. Materials and craftsmanship constrain projects. Orders and reports require time.
- Procedural enemy strengths and broad dispositions, a seed for reproducibility, resource stocks, fatigue, morale, abstract engagements, and a post-battle report.
- Named and automatic local browser saves, no tracking or accounts; no fetched images, fonts, or dependencies.

Try: `Gather every broomstick from the peasantry and make improvised spears`, `Send scouts towards the village`, `I will go to the watchtower with my bodyguards`, `Order the archers to hold the wall`, or `Summon the quartermaster for a report`. Time progresses continuously at 1× by default, including while writing orders. Select acceleration up to one simulated day per real second. When enemy activity becomes known through reports, acceleration stops at that simulated minute and returns to 1×. Time pauses when the browser is closed; named save slots and autosave are stored in the browser. The offline rules interpreter supports a bounded vocabulary, not unrestricted reasoning. Unsupported orders ask for clarification rather than silently inventing results.

## Optional local AI (no per-prompt fees)

Install Ollama from its official site, choose and download an appropriate locally runnable model for your hardware, and start Ollama. Model downloads and running the game require storage, RAM and electricity. Model-specific license terms apply. Start `python server.py` and open the local URL above. Click **AI settings**, enter the exact installed model name (see `ollama list`), and connect. All AI inference is performed through the local Ollama service on `127.0.0.1:11434`; no remote model, credentials or key. The AI is an optional intent parser and project proposer, never a judge that directly rewrites the game state. The engine validates known units, places, resources, actions, delays and quantities. The hosted static demo cannot proxy local inference; use the local installation for AI mode. AI capacity depends on available hardware and model quality.

## Development and testing

`node --test engine.test.mjs` (Node 18+; newer versions recommended) checks deterministic scenarios, fog of war, resource accounting, delayed order and report completion, real-time/fast-forward interruption, multi-day supply consumption, custom projects and battle conclusion. `python -m py_compile server.py` checks the local server syntax.

- `engine.mjs`: pure, serializable state and time-based rules; `publicState()` is the information boundary for the UI/interpreter.
- `app.mjs`: command interface, local-model connection, procedural perspective illustration and save handling.
- `server.py`: local-only optional interpreter, and static file server.
- `engine.test.mjs`: regression tests.

## Roadmap and limits

This is a prototype, not yet a historically validated military education simulator. Historical numbers, scenarios, and combat abstractions are illustrative. The enemy uses a simple independent rule-based policy rather than an AI general. A prolonged siege uses a blockade/periodic reported activity abstraction; it is not yet a calibrated historical siege model. More nuanced officer behaviour, legal diplomatic and civilian interactions, terrain occlusion and historical source-backed equipment/economic models are planned. The optional local interpreter can understand more phrasing but only executes the supported action schema. A generic initiative system allows the local model to propose custom assignments with workers, materials, location, duration and a broad game intent; the engine rejects unavailable resources and resolves a bounded outcome. This is a foundation, not unlimited world simulation. The mechanics still need historically sourced parameters and more kinds of consequences. Player command travel is location-based, not free-roaming 3D. A public client-side game has no anti-cheat guarantee against looking at developer tools; the normal interface withholds enemy state.

No required paid services, API keys, or subscriptions. GitHub hosting is subject to its free usage limits; local play remains available independently. No open-source license has been selected yet; public visibility alone does not grant broad reuse rights.
