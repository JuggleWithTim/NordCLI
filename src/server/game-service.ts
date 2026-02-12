import {
  allResourceSlotsFilled,
  BASE_XP_REWARD,
  DECORATIONS,
  levelCurrencyReward,
  PRODUCER_SHOP,
  RESOURCE_META,
  RESOURCE_ORDER,
  type PlayerRecord,
  type ResourceKey,
  xpRequiredForLevel
} from "../shared/game.js";
import { PlayerRepository } from "./db.js";

export type SpinOutcome = {
  landedOn: "resource" | "double" | "empty";
  resource?: ResourceKey;
  xpGained: number;
  leveledUp: boolean;
  currencyGained: number;
  message: string;
};

export class GameService {
  public constructor(private readonly repo: PlayerRepository) {}

  public getPlayer(username: string): PlayerRecord {
    const player = this.repo.getOrCreate(username);
    return this.applyIdleHarvest(player);
  }

  public harvestNow(username: string): { player: PlayerRecord; gained: Record<ResourceKey, number> } {
    const player = this.repo.getOrCreate(username);
    const before = { ...player.inventory };
    const updated = this.applyIdleHarvest(player);
    const gained = RESOURCE_ORDER.reduce(
      (acc, key) => {
        acc[key] = updated.inventory[key] - before[key];
        return acc;
      },
      {} as Record<ResourceKey, number>
    );
    return { player: updated, gained };
  }

  public fillWheelSlot(username: string, resource: ResourceKey): { ok: boolean; message: string; player: PlayerRecord } {
    const player = this.applyIdleHarvest(this.repo.getOrCreate(username));
    if (player.wheel.filled[resource]) {
      return { ok: false, message: `${RESOURCE_META[resource].emoji} slot already filled.`, player };
    }
    const required = RESOURCE_META[resource].required;
    if (player.inventory[resource] < required) {
      return {
        ok: false,
        message: `Need ${required} ${RESOURCE_META[resource].emoji} to fill this slot.`,
        player
      };
    }
    player.inventory[resource] -= required;
    player.wheel.filled[resource] = true;
    this.repo.save(player);
    return { ok: true, message: `Filled ${RESOURCE_META[resource].emoji} wheel slot.`, player };
  }

  public spinWheel(username: string): { player: PlayerRecord; outcome: SpinOutcome } {
    return this.spinWheelAtMarker(username);
  }

  public spinWheelAtMarker(username: string, markerIndex?: number): { player: PlayerRecord; outcome: SpinOutcome } {
    const player = this.applyIdleHarvest(this.repo.getOrCreate(username));
    const doubleEnabled = allResourceSlotsFilled(player.wheel);

    const resolvedMarker =
      Number.isInteger(markerIndex) && markerIndex! >= 0 && markerIndex! <= 7
        ? markerIndex!
        : Math.floor(Math.random() * 8);

    const result = this.resolveMarkerOutcome(player, resolvedMarker, doubleEnabled);

    let xpGained = 0;
    let message = "The wheel stopped on empty. No XP this time.";

    if (result.type === "resource") {
      xpGained = BASE_XP_REWARD;
      message = `Nice! Landed on ${RESOURCE_META[result.resource!].emoji} and gained ${xpGained} XP.`;
    }
    if (result.type === "double") {
      xpGained = BASE_XP_REWARD * 2;
      message = `🎉 JACKPOT! 2X slot hit for ${xpGained} XP.`;
    }

    const levelResult = this.applyXpAndLevels(player, xpGained);
    player.wheel = {
      filled: {
        wood: false,
        stone: false,
        fiber: false,
        water: false,
        seed: false,
        crystal: false
      }
    };
    this.repo.save(player);

    return {
      player,
      outcome: {
        landedOn: result.type,
        resource: result.resource,
        xpGained,
        leveledUp: levelResult.leveledUp,
        currencyGained: levelResult.currencyGained,
        message:
          levelResult.currencyGained > 0
            ? `${message} Level up! +${levelResult.currencyGained} coins.`
            : message
      }
    };
  }

  private resolveMarkerOutcome(
    player: PlayerRecord,
    markerIndex: number,
    doubleEnabled: boolean
  ): { type: "resource" | "double" | "empty"; resource?: ResourceKey } {
    if (markerIndex >= 0 && markerIndex <= 5) {
      const resource = RESOURCE_ORDER[markerIndex];
      if (player.wheel.filled[resource]) {
        return { type: "resource", resource };
      }
      return { type: "empty" };
    }
    if (markerIndex === 6) {
      return doubleEnabled ? { type: "double" } : { type: "empty" };
    }
    return { type: "empty" };
  }

  public placeDecoration(
    username: string,
    decorationKey: (typeof DECORATIONS)[number]["key"],
    x: number,
    y: number
  ): { ok: boolean; message: string; player: PlayerRecord } {
    const player = this.applyIdleHarvest(this.repo.getOrCreate(username));
    if (player.level < 2) {
      return { ok: false, message: "Decorations unlock at level 2.", player };
    }
    const decoration = DECORATIONS.find((d) => d.key === decorationKey);
    if (!decoration) {
      return { ok: false, message: "Unknown decoration.", player };
    }
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      return { ok: false, message: "Invalid coordinates. Use whole numbers: <item#> <x> <y>", player };
    }
    if (x < 0 || y < 0 || x >= player.island.width || y >= player.island.height) {
      return { ok: false, message: "Tile out of bounds.", player };
    }
    if (player.currency < decoration.cost) {
      return { ok: false, message: `Need ${decoration.cost} coins for ${decoration.name}.`, player };
    }

    const idx = y * player.island.width + x;
    player.island.tiles[idx] = decoration.emoji;
    player.currency -= decoration.cost;
    this.repo.save(player);

    return {
      ok: true,
      message: `Placed ${decoration.emoji} ${decoration.name} at (${x},${y}).`,
      player
    };
  }

  public buyProducer(
    username: string,
    producerIndex: number
  ): { ok: boolean; message: string; player: PlayerRecord } {
    const player = this.applyIdleHarvest(this.repo.getOrCreate(username));
    if (!Number.isInteger(producerIndex) || producerIndex < 1 || producerIndex > PRODUCER_SHOP.length) {
      return { ok: false, message: "Invalid producer number.", player };
    }

    const producer = PRODUCER_SHOP[producerIndex - 1];
    if (player.currency < producer.cost) {
      return { ok: false, message: `Need ${producer.cost} coins for ${producer.name}.`, player };
    }

    player.currency -= producer.cost;
    player.producers[producer.resource] += 1;
    this.repo.save(player);

    return {
      ok: true,
      message: `Bought ${producer.emoji} ${producer.name}. +${producer.ratePerMinute}/min ${producer.resource}.`,
      player
    };
  }

  private applyIdleHarvest(player: PlayerRecord): PlayerRecord {
    const now = Date.now();
    const elapsedMinutes = Math.max(0, (now - player.lastHarvestAt) / 60000);
    if (elapsedMinutes < 1) {
      return player;
    }

    for (const key of RESOURCE_ORDER) {
      const gainedPerMinute = player.producers[key];
      const gained = Math.floor(gainedPerMinute * elapsedMinutes);
      player.inventory[key] += gained;
    }
    player.lastHarvestAt = now;
    this.repo.save(player);
    return player;
  }

  private applyXpAndLevels(player: PlayerRecord, xp: number): { leveledUp: boolean; currencyGained: number } {
    if (xp <= 0) {
      return { leveledUp: false, currencyGained: 0 };
    }

    player.xp += xp;
    let leveledUp = false;
    let currencyGained = 0;

    while (player.xp >= xpRequiredForLevel(player.level)) {
      player.xp -= xpRequiredForLevel(player.level);
      player.level += 1;
      leveledUp = true;
      const reward = levelCurrencyReward(player.level);
      player.currency += reward;
      currencyGained += reward;
    }

    return { leveledUp, currencyGained };
  }
}
