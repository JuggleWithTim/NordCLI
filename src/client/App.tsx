import React, { useEffect, useMemo, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import TextInput from "ink-text-input";
import {
  DECORATIONS,
  PRODUCER_SHOP,
  RESOURCE_META,
  RESOURCE_ORDER,
  allResourceSlotsFilled,
  type PlayerRecord,
  xpRequiredForLevel
} from "../shared/game.js";
import type { GameService } from "../server/game-service.js";
import type { SocialService } from "../server/social-service.js";

type Screen = "menu" | "island" | "wheel" | "decorate" | "producers" | "social" | "visit" | "help";

type AppProps = {
  gameService: GameService;
  socialService: SocialService;
  defaultUsername: string;
};

const MENU = ["Island", "Wheel", "Decorations", "Producers", "Social", "Help", "Save & Exit"] as const;
const WHEEL_ROTATION_ORDER = [6, 0, 1, 2, 7, 3, 4, 5] as const;

export function App({ gameService, socialService, defaultUsername }: AppProps): React.JSX.Element {
  const { exit } = useApp();
  const [username, setUsername] = useState(defaultUsername || "");
  const [needsUsername, setNeedsUsername] = useState(!defaultUsername);
  const [screen, setScreen] = useState<Screen>("menu");
  const [menuIndex, setMenuIndex] = useState(0);
  const [flash, setFlash] = useState("Welcome to Island MMO 🌴");
  const [chatInput, setChatInput] = useState("");
  const [visitInput, setVisitInput] = useState("");
  const [decorateInput, setDecorateInput] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [wheelMarker, setWheelMarker] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelTicksRemaining, setWheelTicksRemaining] = useState(0);

  const player = useMemo<PlayerRecord | undefined>(() => {
    if (!username) return undefined;
    return gameService.getPlayer(username);
  }, [username, gameService, refreshTick]);

  useInput((input: string, key: { upArrow?: boolean; downArrow?: boolean; return?: boolean; escape?: boolean }) => {
    if (needsUsername) return;

    if (screen === "menu") {
      if (key.upArrow) setMenuIndex((v: number) => (v - 1 + MENU.length) % MENU.length);
      if (key.downArrow) setMenuIndex((v: number) => (v + 1) % MENU.length);
      if (key.return) {
        const selected = MENU[menuIndex];
        if (selected === "Island") setScreen("island");
        if (selected === "Wheel") setScreen("wheel");
        if (selected === "Decorations") setScreen("decorate");
        if (selected === "Producers") setScreen("producers");
        if (selected === "Social") setScreen("social");
        if (selected === "Help") setScreen("help");
        if (selected === "Save & Exit") exit();
      }
    } else if (key.escape) {
      setScreen("menu");
    }

    if (screen === "island" && (input === "h" || input === "H") && username) {
      const result = gameService.harvestNow(username);
      const total = RESOURCE_ORDER.reduce((sum, keyName) => sum + result.gained[keyName], 0);
      setFlash(`Harvested +${total} resources.`);
      setRefreshTick((v) => v + 1);
    }

    if (screen === "wheel" && username) {
      if (wheelSpinning) {
        return;
      }
      const byNumber = Number(input);
      if (byNumber >= 1 && byNumber <= 6) {
        const resource = RESOURCE_ORDER[byNumber - 1];
        const result = gameService.fillWheelSlot(username, resource);
        setFlash(result.message);
        setRefreshTick((v) => v + 1);
      }
      if (input === "s" || input === "S") {
        const target = Math.floor(Math.random() * 8);
        const baseTicks = 24 + Math.floor(Math.random() * 16);
        const delta = (target - wheelMarker + 8) % 8;
        const totalTicks = baseTicks + ((delta - (baseTicks % 8) + 8) % 8);

        setWheelSpinning(true);
        setWheelTicksRemaining(totalTicks);
        setFlash("🎡 Spinning...");
      }
    }
  });

  useEffect(() => {
    if (!wheelSpinning || screen !== "wheel") {
      return;
    }

    if (wheelTicksRemaining > 0) {
      const timer = setTimeout(() => {
        setWheelMarker((m) => (m + 1) % 8);
        setWheelTicksRemaining((n) => n - 1);
      }, 70);
      return () => clearTimeout(timer);
    }

    if (username) {
      const landedSlot = WHEEL_ROTATION_ORDER[wheelMarker];
      const result = gameService.spinWheelAtMarker(username, landedSlot);
      setFlash(result.outcome.message);
      setRefreshTick((v) => v + 1);
    }
    setWheelSpinning(false);
  }, [wheelSpinning, wheelTicksRemaining, screen, username, gameService, wheelMarker]);

  if (needsUsername) {
    return (
      <Box flexDirection="column">
        <Text color="cyan">🌊 Island MMO</Text>
        <Text>Choose a username:</Text>
        <TextInput
          value={username}
          onChange={setUsername}
          onSubmit={(value: string) => {
            const clean = value.trim();
            if (!clean) return;
            setUsername(clean);
            setNeedsUsername(false);
            setFlash(`Logged in as ${clean}`);
          }}
        />
      </Box>
    );
  }

  if (!player) {
    return <Text>Loading player...</Text>;
  }

  return (
    <Box flexDirection="column" padding={1}>
      <Text color="green">🌴 Island MMO — {player.username}</Text>
      <Text>
        Level {player.level} | XP {player.xp}/{xpRequiredForLevel(player.level)} | Coins {player.currency}
      </Text>
      <Text color="yellow">{flash}</Text>
      <Text>────────────────────────────────────────────────────────</Text>

      {screen === "menu" && <MenuView menuIndex={menuIndex} />}
      {screen === "island" && <IslandView player={player} />}
      {screen === "wheel" && <WheelView player={player} markerIndex={wheelMarker} spinning={wheelSpinning} />}
      {screen === "decorate" && (
        <DecorateView
          player={player}
          input={decorateInput}
          setInput={setDecorateInput}
          onSubmit={(value) => {
            const parts = value.trim().split(/\s+/);
            if (parts.length !== 3) {
              setFlash("Use exactly: <item#> <x> <y> (example: 1 2 3)");
              return;
            }
            const [idxRaw, xRaw, yRaw] = parts;
            const idx = Number(idxRaw);
            const x = Number(xRaw);
            const y = Number(yRaw);
            if (!Number.isInteger(idx) || idx < 1 || idx > DECORATIONS.length) {
              setFlash("Pick a valid decoration number.");
              return;
            }
            if (!Number.isInteger(x) || !Number.isInteger(y)) {
              setFlash("Coordinates must be whole numbers.");
              return;
            }
            const decoration = DECORATIONS[idx - 1];
            const result = gameService.placeDecoration(player.username, decoration.key, x, y);
            setFlash(result.message);
            setDecorateInput("");
            setRefreshTick((v) => v + 1);
          }}
        />
      )}
      {screen === "producers" && (
        <ProducersView
          player={player}
          input={decorateInput}
          setInput={setDecorateInput}
          onSubmit={(value) => {
            const index = Number(value.trim());
            if (!Number.isInteger(index)) {
              setFlash("Enter a producer number.");
              return;
            }
            const result = gameService.buyProducer(player.username, index);
            setFlash(result.message);
            setDecorateInput("");
            setRefreshTick((v) => v + 1);
          }}
        />
      )}
      {screen === "social" && (
        <SocialView
          player={player}
          socialService={socialService}
          input={chatInput}
          setInput={setChatInput}
          setScreen={setScreen}
          setFlash={setFlash}
          onChatSent={() => setRefreshTick((v) => v + 1)}
        />
      )}
      {screen === "visit" && (
        <VisitView
          input={visitInput}
          setInput={setVisitInput}
          socialService={socialService}
          onVisit={(name) => {
            const visited = socialService.visitIsland(name);
            if (!visited) {
              setFlash("Player not found.");
              return;
            }
            setFlash(`Visiting ${name}'s island:\n${renderIsland(visited)}`);
            setScreen("social");
            setVisitInput("");
          }}
        />
      )}
      {screen === "help" && <HelpView />}

      <Text>────────────────────────────────────────────────────────</Text>
      <Text color="gray">↑↓ Move • Enter Select • ESC Back • Island: H harvest • Wheel: 1-6 fill, S spin wheel</Text>
    </Box>
  );
}

function MenuView({ menuIndex }: { menuIndex: number }): React.JSX.Element {
  return (
    <Box flexDirection="column">
      <Text color="cyan">Main Menu</Text>
      {MENU.map((item, i) => (
        <Text key={item} color={i === menuIndex ? "magenta" : undefined}>
          {i === menuIndex ? "❯" : " "} {item}
        </Text>
      ))}
    </Box>
  );
}

function IslandView({ player }: { player: PlayerRecord }): React.JSX.Element {
  return (
    <Box flexDirection="column">
      <Text color="cyan">Your Island</Text>
      <Text>{renderIsland(player)}</Text>
      <Text>Press H to collect idle resources.</Text>
    </Box>
  );
}

function WheelView({
  player,
  markerIndex,
  spinning
}: {
  player: PlayerRecord;
  markerIndex: number;
  spinning: boolean;
}): React.JSX.Element {
  const doubleOn = allResourceSlotsFilled(player.wheel);
  const activeSlot = WHEEL_ROTATION_ORDER[markerIndex];

  return (
    <Box flexDirection="column">
      <Text color="cyan">Carnival Wheel</Text>
      <Text>         {renderWheelSlot(player, 6, doubleOn, activeSlot)}       </Text>
      <Text>
        {renderWheelSlot(player, 5, doubleOn, activeSlot)}           {renderWheelSlot(player, 0, doubleOn, activeSlot)}
      </Text>
      <Text>
        {renderWheelSlot(player, 4, doubleOn, activeSlot)}                 {renderWheelSlot(player, 1, doubleOn, activeSlot)}
      </Text>
      <Text>
        {renderWheelSlot(player, 3, doubleOn, activeSlot)}           {renderWheelSlot(player, 2, doubleOn, activeSlot)}
      </Text>
      <Text>         {renderWheelSlot(player, 7, doubleOn, activeSlot)}       </Text>

      <Text>Legend:</Text>
      {RESOURCE_ORDER.map((resource, i) => (
        <Text key={resource}>
          {i + 1}. {RESOURCE_META[resource].emoji} {resource.padEnd(7)} — need {RESOURCE_META[resource].required}, status:{" "}
          {player.wheel.filled[resource] ? "✅ filled" : "⬜ open"}
        </Text>
      ))}
      <Text>2X slot: {doubleOn ? "✅ active" : "🔒 fill all 6 resources first"}</Text>
      <Text>Always-empty slot: ⬛ (now at bottom)</Text>
      <Text>Controls: 1-6 fill resource slot, S to spin.</Text>
      <Text>{spinning ? "Wheel is spinning..." : "👉 points at the active slot. Filled slot = win."}</Text>
    </Box>
  );
}

function renderWheelSlot(
  player: PlayerRecord,
  slotIndex: number,
  doubleOn: boolean,
  markerIndex: number
): string {
  const prefix = markerIndex === slotIndex ? "👉" : "  ";
  if (slotIndex >= 0 && slotIndex <= 5) {
    const resource = RESOURCE_ORDER[slotIndex];
    return `${prefix}${RESOURCE_META[resource].emoji}${player.wheel.filled[resource] ? "✅" : "⬜"}`;
  }
  if (slotIndex === 6) {
    return `${prefix}2X${doubleOn ? "✅" : "⬜"}`;
  }
  return `${prefix}⬛`;
}

function DecorateView({
  player,
  input,
  setInput,
  onSubmit
}: {
  player: PlayerRecord;
  input: string;
  setInput: (value: string) => void;
  onSubmit: (value: string) => void;
}): React.JSX.Element {
  if (player.level < 2) {
    return (
      <Box flexDirection="column">
        <Text color="cyan">Decorations (visual only)</Text>
        <Text color="yellow">🔒 Decorations unlock at level 2.</Text>
        <Text>Spin the wheel to earn XP, level up, and come back.</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Text color="cyan">Decorations (visual only)</Text>
      <Text>Coins: {player.currency}</Text>
      {DECORATIONS.map((d, i) => (
        <Text key={d.key}>
          {i + 1}. {d.emoji} {d.name} ({d.cost} coins) — no resource production
        </Text>
      ))}
      <Text>Type: &lt;item#&gt; &lt;x&gt; &lt;y&gt; (example: 1 2 3)</Text>
      <TextInput value={input} onChange={setInput} onSubmit={onSubmit} />
    </Box>
  );
}

function ProducersView({
  player,
  input,
  setInput,
  onSubmit
}: {
  player: PlayerRecord;
  input: string;
  setInput: (value: string) => void;
  onSubmit: (value: string) => void;
}): React.JSX.Element {
  return (
    <Box flexDirection="column">
      <Text color="cyan">Producers Shop (adds resource/min)</Text>
      <Text>Coins: {player.currency}</Text>
      {PRODUCER_SHOP.map((p, i) => (
        <Text key={p.key}>
          {i + 1}. {p.emoji} {p.name} ({p.cost} coins) — +{p.ratePerMinute}/min {p.resource} (owned: {player.producers[p.resource]})
        </Text>
      ))}
      <Text>Type producer number to buy:</Text>
      <TextInput value={input} onChange={setInput} onSubmit={onSubmit} />
    </Box>
  );
}

function SocialView({
  player,
  socialService,
  input,
  setInput,
  setScreen,
  setFlash,
  onChatSent
}: {
  player: PlayerRecord;
  socialService: SocialService;
  input: string;
  setInput: (value: string) => void;
  setScreen: (screen: Screen) => void;
  setFlash: (value: string) => void;
  onChatSent: () => void;
}): React.JSX.Element {
  const players = socialService.listPlayers(player.username);
  const messages = socialService.getRecentGlobalChat(8);
  return (
    <Box flexDirection="column">
      <Text color="cyan">Social</Text>
      <Text>Players known: {players.join(", ") || "(just you for now)"}</Text>
      <Text>Press Enter on /visit to choose a player island.</Text>
      <Text>Global chat:</Text>
      {messages.map((m) => (
        <Text key={m.id}>
          [{new Date(m.createdAt).toLocaleTimeString()}] {m.username}: {m.message}
        </Text>
      ))}
      <TextInput
        value={input}
        onChange={setInput}
        onSubmit={(value: string) => {
          const clean = value.trim();
          if (!clean) return;
          if (clean === "/visit") {
            setInput("");
            setScreen("visit");
            return;
          }
          socialService.postGlobalChat(player.username, clean);
          setInput("");
          setFlash("Message sent.");
          onChatSent();
        }}
        placeholder="Type chat message or /visit"
      />
    </Box>
  );
}

function VisitView({
  input,
  setInput,
  onVisit,
  socialService
}: {
  input: string;
  setInput: (value: string) => void;
  onVisit: (name: string) => void;
  socialService: SocialService;
}): React.JSX.Element {
  const known = socialService.listPlayers("");
  return (
    <Box flexDirection="column">
      <Text color="cyan">Visit Island</Text>
      <Text>Known players: {known.join(", ") || "none"}</Text>
      <Text>Type username and press Enter:</Text>
      <TextInput
        value={input}
        onChange={setInput}
        onSubmit={(value: string) => {
          const clean = value.trim();
          if (!clean) return;
          onVisit(clean);
        }}
      />
    </Box>
  );
}

function HelpView(): React.JSX.Element {
  return (
    <Box flexDirection="column">
      <Text color="cyan">Help</Text>
      <Text>- Core flow: Gather resources → fill wheel slots → spin for XP → level up for coins.</Text>
      <Text>- Wheel rules: 6 resource slots, 1 2X slot (only when all 6 filled), 1 always-empty slot.</Text>
      <Text>- Use coins to place emoji decorations on your island.</Text>
      <Text>- In Social, chat globally and use /visit to see another player island.</Text>
    </Box>
  );
}

function renderIsland(player: PlayerRecord): string {
  const rows: string[] = [];
  for (let y = 0; y < player.island.height; y += 1) {
    const start = y * player.island.width;
    const row = player.island.tiles.slice(start, start + player.island.width).join("");
    rows.push(row);
  }
  return rows.join("\n");
}
