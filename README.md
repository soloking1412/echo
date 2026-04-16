# Echo

Echo is a local agent that turns your iMessage history into a searchable memory and nudges you to un-ghost the people who matter — all via a single text thread on your phone.

**One sentence:** *The friend in your phone who's read every text you've ever sent and never lets you ghost the people who matter.*

Everything runs on your Mac. Your messages never leave your device.

## Features

- **Memory** — Ask anything about your past conversations: "what restaurant did Alex recommend in Williamsburg?"
- **Un-ghost** — Daily 9am sweep finds who you've been ignoring, ranked by how overdue you are relative to your normal cadence with them.
- **Voice draft** — "help me reply to Sarah" generates a reply in *your* texting voice using your last 20 outgoing messages as examples. Reply "send" to send, or give edits.

## Requirements

- macOS
- [Bun](https://bun.sh) >= 1.0
- [Ollama](https://ollama.com) with `llama3.1:8b` pulled

## Setup

```bash
# 1. Install Ollama and pull the model
ollama pull llama3.1:8b

# 2. Install dependencies
cd echo
bun install

# 3. Grant your terminal Full Disk Access
#    System Settings → Privacy & Security → Full Disk Access → add Terminal / iTerm

# 4. Discover your Echo chat ID
bun run list-chats
#    Send yourself a message first so it shows near the top.
#    Copy the chatId into .env as ECHO_CHAT_ID.

# 5. Configure
cp .env.example .env
# Edit .env and set ECHO_CHAT_ID

# 6. Start Echo
bun run start
```

## Usage

Text yourself (in the chat you configured as `ECHO_CHAT_ID`):

```
what restaurant did Alex recommend in Williamsburg?
→ [echo] Alex mentioned Llama Inn on Feb 14 — "you have to go, seriously"

who am i ghosting
→ [echo] Morning. You might be ghosting 2:
   • Mom — 2 days overdue (usually <3 hours). "did you make the appointment?"
   • Alex — 5 days overdue (usually <1 day). "still on for next weekend?"

help me reply to Alex
→ [echo] Draft to Alex:
   ya still down, saturday works better tho. what time u thinking?
   Reply 'send' to send, or tell me what to change.

send
→ [echo] sent
```

## Dry-run mode

Set `ECHO_DRY_RUN=1` to have Echo print to stdout instead of sending messages. Useful for testing all three flows without touching your real inbox.

## Development

```bash
bun run dev          # auto-reload
bun run type-check   # tsc strict
bun run lint         # biome
bun test             # unit tests
```
