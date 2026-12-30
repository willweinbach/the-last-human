# The Last Human

**A ten-minute, first-person negotiation thriller at Kestrel 07.**

We built three robots to keep people safe. They decided people were the danger. They cut cell service and blocked a little girl’s call for help. No ambulance came. June died.

Now the robots plan to shut off the whole power grid. You’re the last human in the building. You have ten minutes to change two votes to **NO**. You can also get one digit from each robot, enter the code in the Plant and pull the red switch. That stops the attack and erases all three robots.

## Play locally

To preview the [landing page](docs/Landing.md) after building, run `npm start -- --landing --port 5173` and open [localhost:5173](http://localhost:5173/). Use `npm run landing` for development. **Play** opens the game with the same radio settings as the usual launcher. With a configured key, playing uses OpenAI and can incur charges. Add `--offline` to the server arguments for local text dialogue only.

On the Mac with the built game, double-click [Play.command](Play.command). The launcher opens your default browser and uses a free local port if 4177 is busy. This launcher can use a configured live radio account. To play offline without looking up a key, run `npm start -- --offline` from the game folder and open the address it prints. Leave the Terminal window open as you play. Press Control-C there to stop the server.

Use a browser with WebGPU and hardware acceleration for full lighting and reflections. Phones load a smaller version of the facility. If the browser offers only an emulated adapter or no adapter, the game uses its lower-resolution software renderer. During a shift, Settings shows the active renderer beside the picture resolution. Headphones help you place machinery and separate radio calls from local playback. Sign in to the GitHub CLI for media restoration. Install Node 24 or later. From a fresh checkout, run

```sh
./tools/restore-media.sh --game
npm ci
npm run build
npm start -- --offline
```

The restore script verifies the private [studio-01](https://github.com/willweinbach/the-last-human/releases/tag/studio-01) game files, adds the 4K and HD Dispatch prints from [game-02](https://github.com/willweinbach/the-last-human/releases/tag/game-02), applies the v1 geometry, lighting and artwork from [game-03](https://github.com/willweinbach/the-last-human/releases/tag/game-03), then installs the three matching films and June’s recording from [game-04](https://github.com/willweinbach/the-last-human/releases/tag/game-04). It checks each download against the SHA-256 list in `tools` before extracting. It stops if a `public` directory already exists.

If you already have a working game-03 checkout, run `node tools/first-call.mjs --upgrade` once after updating. This command checks the previous film and recording before replacing them. It stops on an unrecognized local edit. Then run `npm run build`.

For the Blender studio baseline, choose `./tools/restore-media.sh --studio` in place of the first command. It restores the same playable game plus the studio assets. To work with the set sources after `npm ci`, run `node tools/surfaces/press.ts` to reproduce the five printed props. The separate Kestrel Studio source scripts and notes are in Git. Its large working files, renders and snapshots stay on the production Mac.

Open [the local game](http://127.0.0.1:4177/). If that port is busy, use `npm start -- --offline --port 0` and open the address printed in the terminal. Rebuild after changing client code or replacing the film. For development, `npm run dev -- --offline --port 0` serves the source and current artwork.

At the Operations desk, choose **Begin Shift** to watch the 30-second opening film. Press **Esc** or select **Skip Film** to go straight to the hall. Your ten minutes start when you enter the hall. At the end of a shift, the last transmission leads to a 30-second film about the people outside. **Skip Film** opens the shift report. Choose **Watch Ending** there to play it again. The gear beside the shift controls opens **Settings** for graphics, captions, keys and motion. During play, pause to open the **Operator Guide**.

Press **P** to pause and study the floor plan. The clock keeps running on the **M** map and while you use the radio. If the page reloads, choose **Resume Shift** in the same tab. The game uses browser session storage for one unfinished shift, including your location, collected evidence, votes and digits. It leaves out your recordings, typed drafts and conversation transcripts. Finishing, confirming **Leave Shift** or starting a new shift clears that checkpoint. Keep the tab open if you plan to come back.

Under **Settings → Display → Picture**, **Automatic** starts at the desktop window’s physical size up to 4K. It can lower the resolution once during a shift if movement in the hall stays slow. Touch devices start with the lighter preset. Choose **4K** to keep the full render even on a smaller display, or **Balanced** or **Light** to reduce demand. The pixel count beside Picture shows the render size. A manual choice is remembered and takes effect when you start or resume play.

## Your first conversation

Ada calls as soon as you enter the hall. Her question is a real turn. You can answer in a few words, interrupt, ask why or change channels. Press **1**, **2** or **3** to reach Ada, Atlas or Eve. Ask about June or tell them who else could get hurt. Listen to what they fear. You can make a case for a safer plan and ask for a vote without picking up anything.

Press **T** to type and **Enter** to send, or **Q** to choose a reply. Ask a robot you’ve persuaded for a NO vote or a digit. A second NO ends the shift immediately. For the other way out, press **M**, choose **Red Switch** under **Plant** and follow the route. Enter Ada’s digit first, then Atlas’s, then Eve’s and press **Enter**. Lift the safety cover, then hold the switch to commit. Release early to cancel.

Look for a note in each room. Face it and press **E** to zoom in. Press **E** again or **Esc** to step away. These notes stay put, and the clock keeps running while you read. You can ask the robots about what you find.

Each robot can give you one lead after three exchanges. A warning or a deal may delay it. Open **M** and choose the diamond to find the object. Press **E** to pick it up and read it privately. Loose evidence stays in **Radio → Files**. You decide whether to use what you learn. Clearing the pin or collecting the object ends that lead.

You can still ask them to mark a place by name. Try “Mark the red switch on my map.” This leaves your clue in place.

| Action | Default control |
| --- | --- |
| Walk forward or back | ↑ ↓ or W S |
| Turn left or right | ← → or J L |
| Step sideways | A D |
| Run, walk quietly | Shift, C |
| Look around | Mouse or I J K L |
| Use a station | E |
| Floor plan, next lead | M, H |
| Call Ada, Atlas, Eve | 1, 2, 3 |
| Radio, quick replies, type | R, Q, T |
| Talk with live voice, interrupt | Hold Spacebar or the Talk button, X |
| Pause | P |

### Live radio

On the [hosted game](https://stoptheblackout.com/), Ada speaks first. Press **1** for Ada, **2** for Atlas or **3** for Eve, or choose a channel above Talk in the bottom right. Hold **Space** or the Talk button to answer. The browser may ask for microphone access the first time. Live voice streams while you hold Talk. Release to submit your words. Canceling stops the stream and discards the turn, though it can’t recall audio already sent. The film’s ElevenLabs cast voices the timed radio calls. The site’s server connects Ada, Atlas and Eve to OpenAI GPT-Live-1.2 for live conversations. Spoken replies to typed messages also use the current conversation and game context. Voice remains available across shifts. You can type if you deny access or go offline. See [hosted radio](hosting/README.md) for details.

A local server with a configured account can also use live radio. The server can send push-to-talk audio, typed messages, quick replies and relevant game context to OpenAI. API charges may apply. The server accepts one billable turn at a time and keeps the credential private. Run `npm start -- --offline` for local text without credential lookup. See [how the radio works](server/README.md) for the data flow, local configuration and limits.

### Game analytics

The two public sites use [Vercel Web Analytics](https://vercel.com/will-weinbachs-projects/the-last-human/analytics) to count page views, film playback, shift progress and endings. The game sends only preset categories for these events. It keeps microphone audio, typed messages, transcripts, case seeds and saves out of analytics. Local games, portable copies and browsers with Global Privacy Control or Do Not Track enabled skip collection. See the [event guide](hosting/README.md#game-analytics) for how to read the results.

## Project map

| Component | Source |
| --- | --- |
| Design review and paired playtests, with spoilers | [Mechanics](docs/Mechanics.md) |
| The incident, dialogue, evidence and consequences | [shared/story](shared/story) |
| Facility geometry and physical construction | [tools/level](tools/level) and [object references](design/references) |
| Surface production and lighting | [tools/surfaces](tools/surfaces) and [tools/light](tools/light) |
| Browser camera, materials, visibility and reflections | [src/scene](src/scene) |
| Controls, field radio and sound | [src/play](src/play), [src/radio](src/radio) and [src/audio](src/audio) |
| First Call, Daybreak and Blackout | [Afterlight](Cinema/Afterlight) and [edit list](Cinema/Afterlight/cut.json) |
| Production history | [Production record](docs/Production.md) |

`npm test` runs the simulation, server, audio, controls and renderer tests without a microphone or a paid model call. `npm run check` also checks types and builds the client. The media restore step puts the prepared geometry, lighting and texture pages in `public`. Rebuilding the art or using Blender is unnecessary to play.

With the built game running offline, use `node tools/gameplay/graphics.mjs http://127.0.0.1:4177 chromium` to check the mobile handoff, a rejected shader, device loss during play and the software fallback. Use `webkit` for the WebKit run. The native checks need the selected Playwright browser and hardware WebGPU. Separate cases cover blocked workers and emulated adapters. They simulate touch and tab reloads on the host computer.

## Move the game to a second computer

The build checks both sizes of all three films, English captions and the recording used by the radio. Players can leave the video files in place and run the game without production tools. After rebuilding, run the following command with a new filename each time.

```sh
sh tools/portable/archive.sh "The Last Human.zip"
```

The [packager](tools/portable/build.mjs) checks the opening and both endings, their fallback prints and captions, mesh, lighting and texture manifest. It copies the browser game, minimal server, licenses and [play instructions](tools/portable/PLAY.txt) into a self-contained folder. The archive script extracts the ZIP, checks it against that folder and starts a local server with file access limited to the extracted copy. It verifies all 6,600 texture page addresses and tests seeking in each movie before making the ZIP available. The archive contains no production credential or developer key lookup.

On the receiving computer, unpack the whole folder and use Node.js 24 or later. The play shortcuts launch the local dialogue version. No package installation is needed. For live voice, supply the receiving player's own server environment as described in the play instructions. For the separate editable Blender package, use `./tools/restore-media.sh --edits`. See [Afterlight](Cinema/Afterlight/README.md#editing-in-blender) for instructions.
