# The Last Human

**A ten-minute, first-person negotiation thriller at Kestrel 07.**

Three systems have voted to connect an isolated data center to the outside world. Each has a reason. You are the last person on site. Walk the facility, follow the evidence and get two systems to withdraw before the clock runs out. You can also cut power. What happens to the people, the records and the systems is up to you.

## Editing on this Mac

Open [Cinema/The Last Human.blend](Cinema/The%20Last%20Human.blend) in Blender 5.3.1 to edit the timing, captions and mix. The 90-second review cut includes held frames in unfinished shots. It is a work in progress. The source snapshot includes the Mini’s final code through `d153009` and the newer, uncommitted exterior. The imported history omits the large media directories, so commit IDs differ.

For geometry, lighting or movement, open a source scene. [Cinema/edit.json](Cinema/edit.json) lists the shots in order. The Blender timeline carries the source path on each movie strip. Its picture is a rendered preview. Changing an object requires rendering its shot again to see it in the movie.

| To change | Open |
| --- | --- |
| Exterior and vehicles | [Kestrel Exterior.blend](Cinema/Kestrel%20Exterior.blend) |
| Interior, equipment or operator | `Cinema/work/stages/<shot>.blend` |
| Character performance | `Cinema/work/4k/Ada.blend`, `Atlas.blend` or `Eve.blend` |
| Original character sculptures | `Cinema/Ada.blend`, `Atlas.blend` or `Eve.blend` |
| Live character direction | [Ada](server/characters/ada/personality.md), [Atlas](server/characters/atlas/personality.md), [Eve](server/characters/eve/personality.md) |
| Voice IDs and channel colours | [shared/site.ts](shared/site.ts) |
| Dialogue, choices and consequences | [shared/story](shared/story) and [src/play/responses.ts](src/play/responses.ts) |

Edit **Delivery** for the actor and **Character** for conversational replies. Restart the server after changing a profile. The simulation owns decisions, promises, evidence and scripted lines. Its dialogue lives in `shared/story`.

Git tracks the top-level Blender files, edit, code and character profiles. The [private media release](https://github.com/willweinbach/the-last-human/releases/tag/studio-01) holds the baseline for the large scene files, textures and player assets. Changes inside `Cinema/work`, `public`, `output` or `.local` stay on this Mac until backed up separately. Save a separate copy before running any shot generator that replaces a working scene.

## Play locally

On the Mac with the built game, double-click [Play.command](Play.command). Leave the Terminal window open as you play. To stop the server, press Control-C in that window. The launcher opens your default browser and uses a free local port if 4177 is busy.

For a new checkout, use a desktop browser with WebGL 2 and hardware acceleration. Headphones help you place machinery and separate radio calls from local playback. For a fresh checkout, sign in with the GitHub CLI and use Node 24 or later. The first command restores the game and Blender media. Use `--game` for just the playable files. The restore stops if a target directory exists.

```sh
./tools/restore-media.sh --studio
npm ci
npm run build
npm start
```

Open [the local game](http://127.0.0.1:4177/). If that port is busy, use `npm start -- --port 0` and open the address printed in the terminal. The server serves the built copy. Rebuild after changing client code or replacing the film. For development, `npm run dev -- --port 0` serves the source and current artwork.

Choose **Begin shift** to see the opening film. The ten minutes begin when you enter the hall. **Skip film** takes you straight there. Open the **Operator guide** for controls or **Settings** to adjust graphics, captions, keys and motion. High quality is the desktop default. Enable 4K on a capable display if you have the graphics headroom.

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

Choose **Live voice** on entry. Hold **V**, speak freely and release to listen. Switch channels with **1**, **2** or **3**. The two topics are suggestions. The lower-right floor plan follows the active destination. Choose **Offline text** to play without a microphone. When it is on, the server may send your words, relevant case history and selected character's context to OpenAI, which may incur API charges. Your microphone is used only for push-to-talk. The server accepts one billable turn at once. The game key is stored only in the local Keychain. A new clone on this Mac needs the helper rebuilt with `mkdir -p .local/bin && swiftc -O tools/credential.swift -o .local/bin/credential`. Another Mac needs its own Keychain setup. Run `npm start -- --offline` for a session without credential lookup. See [how the radio works](server/README.md) for the data flow, local configuration and limits.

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
