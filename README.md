# Terminal Island MMO (Node.js)

Chill idle farming MMO prototype for terminal play.

## What this scaffold includes

- Node.js + TypeScript + Ink CLI UI
- SQLite persistence (`better-sqlite3`)
- Per-player island with emoji tiles
- Idle resource generation
- Carnival wheel progression loop with your rule set:
  - 8-slot behavior represented as **6 resource slots + 1 conditional 2X slot + 1 always empty slot**
  - Fill slots with gathered resources
  - Spin anytime
  - 2X only active when all 6 resource slots are filled
- Leveling and currency rewards
- Global chat (stored in DB)
- Island visiting (lookup by username)

## Run locally

```bash
npm install
npm run dev
```

## Controls

- `↑/↓` navigate menu
- `Enter` select
- `Esc` back
- Island screen: `H` harvest now
- Wheel screen: `1..6` fill resource slot, `S` spin
- Social screen: type message and Enter, `/visit` to choose a player

## SSH login flow (production target)

The app reads username from `SSH_USER` (fallback to `USER`).

Recommended deployment shape:

1. Provision Linux VM with OpenSSH and Node.js.
2. Create dedicated user, e.g. `game`.
3. Configure SSH to launch the game directly on login:

```sshconfig
Match User game
  ForceCommand /usr/bin/env SSH_USER=$USER /usr/bin/node /opt/terminal-island-mmo/node_modules/tsx/dist/cli.mjs /opt/terminal-island-mmo/src/index.tsx
```

4. Players connect with:

```bash
ssh game@your-server
```

## Notes

- This is an MVP scaffold in a single-process architecture.
- Next step for full MMO scale: split session frontend and realtime game backend over WebSockets, add auth hardening and moderation tools.
