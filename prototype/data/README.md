# Editing chat and Bill's lines

Everything Bill says and everything chat types lives in three spreadsheet files in this folder. You can change them without touching any code.

| File | What's in it | Columns |
|---|---|---|
| `chat_messages.csv` | The messages chat can send | `type`, `message`, `username`, `notes` |
| `chat_usernames.csv` | Names that chat messages are posted under | `username` |
| `streamer_script.csv` | Bill's lines, played top to bottom | `line`, `seconds` |
| `loading_screen.csv` | The joke loading screen when the page opens | `line`, `seconds`, `pose`, `head`, `bar`, `notes` |

## What the columns mean

**chat_messages.csv**
- `type` must be exactly one of:
  - `dent`: a fan. Praise, or at least something that looks like praise. Raises Self-Regard when Bill reads it. Deleting it raises Paranoia.
  - `neutral`: normal chat. No effect.
  - `detractor`: a troll. Lowers Self-Regard and raises Rage and Paranoia when Bill reads it. The player should delete these.
- `message` is the text that appears in chat. Emoji are fine.
- `username` is optional. Leave it blank and the message gets a random name from `chat_usernames.csv`. Fill it in and the message **always** comes from that chatter. It's still picked at random along with the others, so it shows up in some streams and not others. Use this for a regular's catchphrase, or anything that only makes sense from one person. The name doesn't need to be in `chat_usernames.csv`.
- `notes` is for you. The game ignores it. Use it for where a message came from, ideas, or anything else.

You can add more columns of your own (for example `source` or `date_saved`). The game only reads the columns it knows.

**chat_usernames.csv**
- One name per row under `username`. Each stream shuffles them and assigns them to messages.

**streamer_script.csv**
- `line` is what Bill says. Lines play in order from top to bottom over the 60-second stream.
- `seconds` is optional. Leave it blank and the line gets an equal share of the leftover time. Put a number in to keep that line up for exactly that long.

## The loading screen

When the page opens, Bill sits on a loading bar and complains before the game appears. `loading_screen.csv` is its timeline: each row is one moment, played top to bottom.

- `line`: what Bill says. Leave it blank for a moment where he says nothing.
- `seconds`: how long the moment lasts.
- `pose`: what his body does:
  - `swivel`: turns side to side, like on stream (without the chair)
  - `flipoff`: holds up both middle fingers
  - `flipoff1`: holds up one middle finger
  - `front`: sits still, facing you
  - `threequarter`: sits still, turned to the side
- `head`: his face: `neutral`, `angry`, `yelling`, `smug`, `whiny`, `raging`, `joy` or `grin`. While he swivels, the matching 3/4 face is used when he's turned. To add more faces, list them in `js/assets.js` under `loadingScreen`.
- `bar`: where the loading bar should be (0 to 100) by the end of the moment. It slides there over the moment's `seconds`, so a short moment with a big jump makes it shoot ahead. Blank keeps it where it was.
- `notes`: for you. The game ignores it.

When the last row ends, it fades into the game. Players can click or press any key to skip. To turn it off while you're testing, set `enabled: false` under `loadingScreen` in `js/config.js`.

## How many you need

Each stream uses **10 dent, 12 neutral and 6 detractor** messages, picked at random from the file. You can have as many as you like; more means less repetition between streams. If a type has fewer than a stream needs, some messages repeat, and the start screen tells you.

Those numbers, and what each type does to Bill's stats, are in `js/config.js` under `chatMix`.

## Editing the files

Use whichever program you like:

- **Excel**: open the file, edit, then **File → Save**. If Excel asks about keeping the format, choose **Keep Current Format** (CSV).
  If you use Save As, choose **CSV UTF-8 (Comma delimited)**. Plain "CSV" can break emoji and accented letters.
- **Google Sheets**: **File → Import** the file, edit, then **File → Download → Comma-separated values (.csv)**. Save it over the old file in this folder with the same name.
- **VS Code**: edit it as text. One row per line, cells separated by commas. A cell that contains a comma or a quote mark must be wrapped in quotes, and a quote inside it is written twice:
  `detractor,"Bill, nobody ""likes"" you",,`
  Spreadsheet programs add these quotes for you.

Keep the first row (the column names) as it is.

## Checking your changes

Run the game (see `../README.md`). The start screen shows what it loaded, for example:

> Loaded 14 dent, 16 neutral, 9 detractor messages, 28 usernames, 11 lines.

If something is wrong, a list underneath says which file and which row, for example:

> chat_messages.csv row 39: type "detracter" isn't one of dent, neutral, detractor.

The row number matches the row number in Excel or Google Sheets. Bad rows are skipped; everything else still works.

## Saving to GitHub

When you're happy, commit the changed CSV files in GitHub Desktop and push. GitHub can display CSV files as tables, so you can check them on the website too.

## A note about real usernames and messages

This repo is public, so anything committed here can be seen by anyone. If you've collected real usernames or messages from a real chat, consider changing or anonymizing the usernames before committing them. They belong to real people who didn't agree to be in the game.
