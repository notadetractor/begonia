# GoutSydeBill — Stream Prototype (HTML/JS)

A playable 60-second stream. You're Bill's moderator: delete his Detractors before he reads them, and leave his Dents alone.

This is the **design prototype**: a quick place to try ideas and tune numbers. The full game is being built in Godot.

## Running it

The game reads its chat and script from spreadsheet files, which browsers only allow over a web server. So instead of double-clicking `index.html`:

1. Open the **whole repo folder** in VS Code (**File → Open Folder**).
2. Install the **Live Server** extension (by Ritwick Dey) from the Extensions panel. You only need to do this once.
3. Open `prototype/index.html` and click **Go Live** in the bottom-right corner of VS Code.

Your browser opens the game, and it reloads automatically whenever you save a file.

If you double-click `index.html` instead, the start screen tells you it can't load the chat. That's expected.

## What to edit

| File | What it controls |
|---|---|
| `data/chat_messages.csv` | What chat says, whether each message is from a Dent, a Detractor or neither, and which chatter posts it |
| `data/chat_usernames.csv` | The names chat messages are posted under |
| `data/streamer_script.csv` | Everything Bill says during a stream |
| `data/loading_screen.csv` | The joke loading screen when the page opens |
| `data/post_stream.csv` | After the stream "ends": Nightbot's roadmap messages and Bill's meltdown |
| `js/config.js` | All the numbers: stream length, chat timing, what each message does to Bill's stats, starting stats, the 220 warnings |
| `js/assets.js` | Which art file is used where, and the hoof cursor |

`data/README.md` explains the spreadsheet files step by step.

## Bill's stats

| Stat | Range | Danger |
|---|---|---|
| Followers, Money | Any number | (none yet) |
| Self-Regard | 0–220 | **Low**: 220 WARNING at 44 or below, 220 at 17 or below |
| Paranoia | 0–220 | **High**: 220 WARNING at 180, 220 at 220 |
| Rage | 0–220 | **High**: 220 WARNING at 180, 220 at 220 |

The 0–220 stats also show a band (Very low, Low, Moderate, High, Very high, Extreme), NSO's ranges doubled. Bands, thresholds and starting values are in `js/config.js` under `stats` and `startingStats`. What happens at 220 is still to be designed; for now the stat flashes and a banner appears.

## What chat does to Bill

Each stream uses a fixed number of messages from each type (`chatMix` in `js/config.js`):

| Type | Per stream | When Bill reads it | When you delete it |
|---|---|---|---|
| Dent | 10 | Self-Regard +2 | Paranoia +3 |
| Neutral | 12 | nothing | nothing |
| Detractor | 6 | Self-Regard −5, Rage +4, Paranoia +3 | nothing |

So a perfectly moderated stream gives **+20 Self-Regard**, and an unmoderated one **−10**. You have 6.5 seconds to delete each message before Bill reads it (`readDelaySeconds`). Only the order, the exact texts and the random usernames are shuffled.

## How the code is organized

| File | Job |
|---|---|
| `js/content-loader.js` | Reads the CSV files in `data/` and reports mistakes. |
| `js/game-state.js` | Bill's stats and the Day Stream / Break / Night Stream calendar. |
| `js/stream-event.js` | The rules of a stream: chat schedule, read timer, deletion, results. No drawing. |
| `js/stream-view.js` | Draws the stream and reacts to events. No rules. |
| `js/stream-scene.js` | Draws the room and Bill, and sizes the stream window to fit the room. |
| `js/monitor.js` | Bill's monitor: the NSO-style desktop after the end card, its icons and windows. |
| `js/desk-windows.js` | Movable desktop windows: drag, resize, minimize, maximize, close, taskbar and START menu. |
| `js/rgb-app.js` | RGB: poke and pet Bill (`data/rgb_pokes.csv`). |
| `js/room-view.js` | Draws Bill's room framed on him, for the Webcam and RGB windows. |
| `js/trinkets.js` | The Trinkets closet: put trinkets on Bill's set. |
| `js/khetamari.js` | Khetamari Dentmacy, the minigame (settings in `js/config.js` under `khetamari`). |
| `js/post-stream.js` | The after-stream: Nightbot keeps posting until Bill hits 220, then the glitch and the end card. |
| `js/loading-screen.js` | The joke loading screen: Bill on the loading bar. |
| `js/ui-skin.js` | Applies the window art and the hoof cursor. |

**Fonts:** PixelMplus, in `assets/fonts/` with its license. See `assets/fonts/README.md`.
| `js/main.js` | Loads everything and runs the game loop. |

## Art

Files in `assets/` keep the artist's names, and their originals are in `../art-source/`. To update a piece of art, copy the new file from `art-source/` over the one in `assets/` with the same name.

- **Room:** `assets/backgrounds/bg_layer1.png`–`bg_layer6.png` (320×200 each), stacked back to front. Bill sits between layer 3 (side table) and layer 4 (desk), at `billPosition` in `js/assets.js`.
- **Bill:** stacked 64×64 layers: chair, then body, then head. Poses are `front`, `threeQuarter` (the artist's `side`/`34` files) and `profile`. While Bill talks, he swivels front → 3/4 → front → mirrored 3/4. Speed and order are in `js/config.js` under `bill`.
- **Window frame:** `assets/ui/titlebar_*.png` and `window_*.png` are cut from the artist's `window_1.png`. Their border sizes are in `js/assets.js` under `ui`.
- **Stat icons:** each stat in the bar along the bottom has one of Bill's mood heads: joy (Followers), grin (Money), smug (Self-Regard), anxious (Paranoia), raging (Rage). They're the artist's 64×64 head sprites, cropped to the face and drawn at 2×. To change one, point it at a different head file in `js/assets.js` under `statIcons`.
- **Bill's monitor:** desktop icons are in `assets/ui/icons/`, listed with their labels and the window each opens in `js/assets.js` under `monitor`. Stream, Trinkets, Usurp, Fans and Hall of Fame use the artist's trinkets; RGB, Hang Out, Xitter and Email are placeholder icons (`icon_*.png`) for the artist to replace. Apps that aren't built yet open a "Coming soon" window. Window starting positions are in `js/config.js` under `monitor.windows`. Stream types, the day and the Messages text are in `js/config.js` under `monitor`. The side panels are the edges of Bill's room.
- **Hoof cursor:** `piggycursorC1.png` normally, `piggycursorC2.png` while the mouse button is held. `hotspot` sets the exact pixel that clicks, and `scale` makes it bigger.
- Pixel art is always scaled by whole numbers (2×, 3×) when there's room, so pixels stay sharp.


## Version tags

`index.html` loads every script and the stylesheet with `?v=...` at the end (for example `js/main.js?v=20261221a`). Changing that tag makes browsers download fresh copies instead of mixing old and new files. Claude bumps it with each update.
