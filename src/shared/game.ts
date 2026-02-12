export type ResourceKey = "wood" | "stone" | "fiber" | "water" | "seed" | "crystal";

export type Inventory = Record<ResourceKey, number>;
export type Producers = Record<ResourceKey, number>;

export type WheelState = {
  filled: Record<ResourceKey, boolean>;
};

export type PlayerIsland = {
  width: number;
  height: number;
  tiles: string[];
};

export type PlayerRecord = {
  username: string;
  level: number;
  xp: number;
  currency: number;
  lastHarvestAt: number;
  inventory: Inventory;
  producers: Producers;
  island: PlayerIsland;
  wheel: WheelState;
};

export const RESOURCE_ORDER: ResourceKey[] = ["wood", "stone", "fiber", "water", "seed", "crystal"];

export const RESOURCE_META: Record<ResourceKey, { emoji: string; perMinute: number; required: number }> = {
  wood: { emoji: "🪵", perMinute: 2, required: 8 },
  stone: { emoji: "🪨", perMinute: 2, required: 8 },
  fiber: { emoji: "🌿", perMinute: 3, required: 10 },
  water: { emoji: "💧", perMinute: 2, required: 7 },
  seed: { emoji: "🌰", perMinute: 1, required: 5 },
  crystal: { emoji: "🔹", perMinute: 1, required: 4 }
};

export const DECORATIONS = [
  { key: "tree", emoji: "🌴", name: "Palm Tree", cost: 20 },
  { key: "flower", emoji: "🌸", name: "Flower", cost: 14 },
  { key: "bench", emoji: "🪑", name: "Bench", cost: 25 },
  { key: "house", emoji: "🏠", name: "Tiny House", cost: 65 }
] as const;

export const PRODUCER_SHOP = [
  { key: "lumberyard", emoji: "🪵", name: "Lumber Yard", resource: "wood", ratePerMinute: 1, cost: 35 },
  { key: "quarry", emoji: "🪨", name: "Quarry", resource: "stone", ratePerMinute: 1, cost: 35 },
  { key: "greenhouse", emoji: "🌿", name: "Greenhouse", resource: "fiber", ratePerMinute: 1, cost: 45 },
  { key: "well", emoji: "💧", name: "Well", resource: "water", ratePerMinute: 1, cost: 32 },
  { key: "seed-barn", emoji: "🌰", name: "Seed Barn", resource: "seed", ratePerMinute: 1, cost: 40 },
  { key: "mine", emoji: "🔹", name: "Crystal Mine", resource: "crystal", ratePerMinute: 1, cost: 55 }
] as const;

export const BASE_XP_REWARD = 20;

export function xpRequiredForLevel(level: number): number {
  return 40 + level * level * 12;
}

export function levelCurrencyReward(nextLevel: number): number {
  return 12 + nextLevel * 5;
}

export function makeEmptyInventory(): Inventory {
  return {
    wood: 0,
    stone: 0,
    fiber: 0,
    water: 0,
    seed: 0,
    crystal: 0
  };
}

export function makeEmptyProducers(): Producers {
  return {
    wood: 0,
    stone: 0,
    fiber: 0,
    water: 0,
    seed: 0,
    crystal: 0
  };
}

export function makeDefaultIsland(): PlayerIsland {
  const width = 8;
  const height = 6;
  return {
    width,
    height,
    tiles: Array.from({ length: width * height }, () => "🟦")
  };
}

export function makeEmptyWheelState(): WheelState {
  return {
    filled: {
      wood: false,
      stone: false,
      fiber: false,
      water: false,
      seed: false,
      crystal: false
    }
  };
}

export function allResourceSlotsFilled(wheel: WheelState): boolean {
  return RESOURCE_ORDER.every((resource) => wheel.filled[resource]);
}
