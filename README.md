# Ars Belli

A free, browser-based historical command simulator. The player is one commander, with limited intelligence, a retinue, and orders delivered by people rather than a god-view RTS cursor. Each battle is independent.

## Play for free

The offline game requires no account, paid API, cloud compute or installation. Play via [GitHub Pages](https://garrett7123.github.io/ars-belli/), or download/clone this repository, open a terminal in its folder, run `python server.py` (or `python3 server.py`), and visit `http://127.0.0.1:8000`. Python 3.9+ is needed for the local server; it uses only the standard library. No dependencies to buy or install with npm. For static play, any ordinary local web server also works.

## First playable release

- Four original, fictional battle types: a medieval keep defence, an early medieval field battle at a ford, an ancient Roman marching column, and a prolonged siege (30, 60, 90 or 120 days). Choose a type explicitly or select a random situation. All player factions are European. Temporary detachments can be recruited from individual companies, divided into groups, brought to the commander, and tasked with a conditional start. Recruitment depends on time and available men; gate orders are sent independently.
- Terrain rendered in a lightweight 3D-style first-person perspective with stonework, parapets, gate doors, buildings, trees and the appropriate outer defences. Eight bearings let you look in all directions. Enemy silhouettes represent visible groups, not exact troop counts. The commander knows their own stronghold through a survey and a schematic of its owned interior; no enemy positions or field god view are available. Each fort has a seed-selected wet moat, dry ditch or no continuous moat, plus walls, gates, workshops, water supply, accommodation, storehouses and internal facilities. Move with your personal guards by issuing orders; look left/right without moving.
- Scout reports with observation and receipt times; opposing strength is hidden until the exercise ends. Friendly counts are last confirmed, not omniscient.
- Type natural-language orders, including scouting, changing your location, assigning companies, requisitioning, distributing rations, asking for reports, resting, repairs and commissioning improvised arms. Materials and craftsmanship constrain projects. Orders and reports require time.
- Procedural enemy strengths and broad dispositions, a seed for reproducibility, resource stocks, fatigue, morale, abstract engagements, and a post-battle report.
- Named and automatic local browser saves, no tracking or accounts; no fetched images, fonts, or dependencies.

Try: `Gather every broomstick from the peasantry and make improvised spears`, `Send scouts towards the village`, `I will go to the watchtower with my bodyguards`, `Order the archers to hold the wall`, or `Summon the quartermaster for a report`. New battles and same-seed restarts begin paused at 00:00:00 elapsed; local historical time is shown separately. Press Resume to progress continuously at 1×, including while writing orders. Named saves load paused at their saved elapsed time. Select acceleration up to one simulated day per real second. When enemy activity becomes known through reports, acceleration stops at that simulated minute and returns to 1×. Time pauses when the browser is closed; named save slots and autosave are stored in the browser. The basic rules interpreter supports a bounded vocabulary, not unrestricted reasoning. Enable one of the local language-model modes for open-ended orders. Unsupported orders ask for clarification rather than silently inventing results.

## Optional in-browser AI (no per-prompt fees)

On the GitHub Pages version, select **Enable free AI** → **Run AI in this browser**. Choose a local model; the initial download can be several GB. WebGPU, compatible graphics hardware, sufficient RAM/VRAM and disk space are required. The model is cached by the browser when possible; downloaded files come from the WebLLM CDN/model hosts, but inference and your orders stay on your device. No API key, account, remote inference service or per-order fee. The 3B model balances size and capabilities, the 7B model is more capable but larger, and the 1.5B model is a lower-resource choice. Actual quality and compatibility vary. The game keeps running while model computation occurs in a web worker. This integration has not been validated on all hardware; Ollama remains an alternative.

The interpreter can propose bounded, arbitrary special assignments and generic stock transfers; it does not directly edit game state. For example, `Collect all the oil into pots in the courtyard.` is translated into a stock transfer with a destination and container constraint; the game checks available oil, empty pots, labour and delay. The same mechanism applies to other known supplies and containers. The amount moved may be less than the amount requested. Inventory is displayed by location. Unsupported or insufficiently modelled circumstances are identified rather than blamed on the wording.

## Optional installed Ollama AI (no per-prompt fees)

Install Ollama from its official site, choose and download an appropriate locally runnable model for your hardware, and start Ollama. Model downloads and running the game require storage, RAM and electricity. Model-specific license terms apply. Start `python server.py` and open the local URL above. Click **AI settings**, enter the exact installed model name (see `ollama list`), and connect. All AI inference is performed through the local Ollama service on `127.0.0.1:11434`; no remote model, credentials or key. The AI is an optional intent parser and project proposer, never a judge that directly rewrites the game state. The engine validates known units, places, resources, actions, delays and quantities. The hosted static demo cannot proxy Ollama inference; use browser AI on the hosted website, or the local installation for Ollama. AI capacity depends on available hardware and model quality.

## Development and testing

`node --test engine.test.mjs` (Node 18+; newer versions recommended) checks deterministic scenarios, fog of war, resource accounting, delayed order and report completion, real-time/fast-forward interruption, multi-day supply consumption, custom projects and battle conclusion. `python -m py_compile server.py` checks the local server syntax.

- `engine.mjs`: pure, serializable state and time-based rules; `publicState()` is the information boundary for the UI/interpreter.
- `app.mjs`: command interface, local-model connection, procedural perspective illustration and save handling.
- `local-ai.mjs`, `ai-worker.mjs`: optional in-browser WebGPU inference, prompt and JSON validation.
- `server.py`: local-only optional Ollama interpreter, and static file server.
- `engine.test.mjs`: regression tests.

## Roadmap and limits

This is a prototype, not yet a historically validated military education simulator. Historical numbers, scenarios, and combat abstractions are illustrative. Night is currently represented by simplified clock conditions, not seasonally calibrated light. Detached-party preparations and outcomes are abstract; the simulator does not yet model every detail of each novel plan. The enemy uses a simple independent rule-based policy rather than an AI general. A prolonged siege uses a blockade/periodic reported activity abstraction; it is not yet a calibrated historical siege model. More nuanced officer behaviour, legal diplomatic and civilian interactions, terrain occlusion and historical source-backed equipment/economic models are planned. The optional local interpreter can understand more phrasing but only executes the supported action schema. A generic initiative system allows the local model to propose custom assignments with workers, materials, location, duration and a broad game intent; the engine rejects unavailable resources and resolves a bounded outcome. This is a foundation, not unlimited world simulation. The mechanics still need historically sourced parameters and more kinds of consequences. Player command travel is location-based, not free-roaming 3D. A public client-side game has no anti-cheat guarantee against looking at developer tools; the normal interface withholds enemy state.

No required paid services, API keys, or subscriptions. GitHub hosting is subject to its free usage limits; local play remains available independently. No open-source license has been selected yet; public visibility alone does not grant broad reuse rights.
