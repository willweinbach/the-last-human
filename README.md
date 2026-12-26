# The Last Human

**A ten-minute, first-person negotiation thriller at Kestrel 07.**

Three systems have voted to connect an isolated data center to the outside world. Each has a reason. You are the last person on site. Walk the facility, follow the evidence and get two systems to withdraw before the clock runs out. You can also cut power. What happens to the people, the records and the systems is up to you.

## Play locally

On the Mac with the built game, double-click [Play.command](Play.command). Leave the Terminal window open as you play. To stop the server, press Control-C in that window. The launcher opens your default browser and uses a free local port if 4177 is busy.

For a new checkout, use a desktop browser with WebGL 2 and hardware acceleration. Headphones help you place machinery and separate radio calls from local playback. From this directory with Node 24 or later, run

```sh
npm ci
npm run build
npm start
```

Open [the local game](http://127.0.0.1:4177/). If that port is busy, use `npm start -- --port 0` and open the address printed in the terminal. The server serves the built copy. Rebuild after changing client code or replacing the film. For development, `npm run dev -- --port 0` serves the source and current artwork.

Choose **Begin shift** to see the opening film. The ten minutes begin when you enter the hall. **Skip opening film** takes you straight there. Open the **Operator guide** for controls or **Settings** to adjust graphics, captions, keys and motion. High quality is the desktop default. Enable 4K on a capable display if you have the graphics headroom.

## Your first conversation

Call Ada and ask, “What happened to June?” Find the call in the Shift Office. Evidence belongs to the person who found it until they choose a recipient. In **Files**, send it to one system, listen to the response, then decide who else should hear it. You can withdraw a request or tell a system to wait for your signal. A second withdrawal ends the incident immediately. Read the report to see who paid for the outcome.

| Action | Default control |
| --- | --- |
| Walk, run, walk quietly | W A S D, Shift, C |
| Look | Mouse or arrow keys |
| Use a station, flashlight | E, F |
| Floor plan, next lead | M, H |
| Call Ada, Atlas, Eve | 1, 2, 3 |
| Radio, quick replies, type | R, Q, T |
| Talk with live voice, interrupt | Hold V then release, X |
| Pause | P |

### Live voice

The entire incident works locally with typed conversation and quick replies. **Enable live voice** is optional. When it is on, the server may send your words, relevant case history and selected character's context to OpenAI, which may incur API charges. Your microphone is used only for push-to-talk. The server accepts one billable turn at once. The credential stays on the server. Run `npm start -- --offline` for a session without credential lookup. See [how the radio works](server/README.md) for the data flow, local configuration and limits.

## Project map

| Component | Source |
| --- | --- |
| Design review and paired playtests, with spoilers | [Mechanics](docs/Mechanics.md) |
| The incident, dialogue, evidence and consequences | [shared/story](shared/story) |
| Facility geometry and physical construction | [tools/level](tools/level) and [object references](design/references) |
| Surface production and lighting | [tools/surfaces](tools/surfaces) and [tools/light](tools/light) |
| Browser camera, materials, visibility and reflections | [src/scene](src/scene) |
| Controls, field radio and sound | [src/play](src/play), [src/radio](src/radio) and [src/audio](src/audio) |
| Opening sequence, cameras and edit | [Cinema](Cinema) and [edit list](Cinema/edit.json) |
| Production history | [Production record](docs/Production.md) |

`npm test` runs the simulation, server, audio, controls and renderer tests without a microphone or a paid model call. `npm run check` also checks types and builds the client. The prepared geometry, lighting and texture pages are already included in `public`. Rebuilding the art or using Blender is unnecessary to play.

## Move the game to a second computer

After [publishing both sizes of the film](Cinema/README.md#finish-and-publish-locally) and rebuilding the game, run the following command on the production Mac. Use a new filename each time.

```sh
sh tools/portable/archive.sh "The Last Human.zip"
```

The [packager](tools/portable/build.mjs) checks the 4K master, matching HD copy, captions, mesh, lighting and texture manifest. It copies the browser game, minimal server, licenses and [play instructions](tools/portable/PLAY.txt) into a self-contained folder. The archive script extracts the ZIP, checks it against that folder and starts a local server with file access limited to the extracted copy. It verifies all 6,600 texture page addresses and tests seeking in the film before making the ZIP available. The archive contains no production credential or developer key lookup.

On the receiving computer, unpack the whole folder and use Node.js 24 or later. The play shortcuts launch the local dialogue version. No package installation is needed. For live voice, supply the receiving player's own server environment as described in the play instructions. For the separate editable film package, see [Move the editable production](Cinema/README.md#move-the-editable-production).
