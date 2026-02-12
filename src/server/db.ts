import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  makeDefaultIsland,
  makeEmptyInventory,
  makeEmptyProducers,
  makeEmptyWheelState,
  type PlayerRecord,
  type Inventory,
  type Producers,
  type PlayerIsland,
  type WheelState
} from "../shared/game.js";

type PlayerRow = {
  username: string;
  level: number;
  xp: number;
  currency: number;
  last_harvest_at: number;
  inventory_json: string;
  producers_json: string;
  island_json: string;
  wheel_json: string;
};

export type ChatMessage = {
  id: number;
  username: string;
  message: string;
  createdAt: number;
};

export class PlayerRepository {
  private readonly db: Database.Database;

  public constructor(filePath: string) {
    mkdirSync(dirname(filePath), { recursive: true });
    this.db = new Database(filePath);
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS players (
        username TEXT PRIMARY KEY,
        level INTEGER NOT NULL,
        xp INTEGER NOT NULL,
        currency INTEGER NOT NULL,
        last_harvest_at INTEGER NOT NULL,
        inventory_json TEXT NOT NULL,
        producers_json TEXT NOT NULL,
        island_json TEXT NOT NULL,
        wheel_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);

    this.ensurePlayersColumn("producers_json", "TEXT NOT NULL DEFAULT '{}' ");
  }

  private ensurePlayersColumn(column: string, definition: string): void {
    const columns = this.db
      .prepare("PRAGMA table_info(players)")
      .all() as Array<{ name: string }>;
    const exists = columns.some((c) => c.name === column);
    if (!exists) {
      this.db.exec(`ALTER TABLE players ADD COLUMN ${column} ${definition};`);
    }
  }

  public getOrCreate(username: string): PlayerRecord {
    const existing = this.db
      .prepare("SELECT * FROM players WHERE username = ?")
      .get(username) as PlayerRow | undefined;

    if (existing) {
      return this.rowToPlayer(existing);
    }

    const created: PlayerRecord = {
      username,
      level: 1,
      xp: 0,
      currency: 40,
      lastHarvestAt: Date.now(),
      inventory: makeEmptyInventory(),
      producers: makeEmptyProducers(),
      island: makeDefaultIsland(),
      wheel: makeEmptyWheelState()
    };
    this.save(created);
    return created;
  }

  public save(player: PlayerRecord): void {
    this.db
      .prepare(
        `
        INSERT INTO players (
          username, level, xp, currency, last_harvest_at, inventory_json, producers_json, island_json, wheel_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(username) DO UPDATE SET
          level = excluded.level,
          xp = excluded.xp,
          currency = excluded.currency,
          last_harvest_at = excluded.last_harvest_at,
          inventory_json = excluded.inventory_json,
          producers_json = excluded.producers_json,
          island_json = excluded.island_json,
          wheel_json = excluded.wheel_json
      `
      )
      .run(
        player.username,
        player.level,
        player.xp,
        player.currency,
        player.lastHarvestAt,
        JSON.stringify(player.inventory),
        JSON.stringify(player.producers),
        JSON.stringify(player.island),
        JSON.stringify(player.wheel)
      );
  }

  public getExisting(username: string): PlayerRecord | undefined {
    const row = this.db
      .prepare("SELECT * FROM players WHERE username = ?")
      .get(username) as PlayerRow | undefined;
    return row ? this.rowToPlayer(row) : undefined;
  }

  public listUsernames(limit = 50): string[] {
    return (this.db
      .prepare("SELECT username FROM players ORDER BY username ASC LIMIT ?")
      .all(limit) as Array<{ username: string }>).map((row) => row.username);
  }

  public addChatMessage(username: string, message: string): ChatMessage {
    const createdAt = Date.now();
    const result = this.db
      .prepare("INSERT INTO chat_messages (username, message, created_at) VALUES (?, ?, ?)")
      .run(username, message, createdAt);
    return {
      id: Number(result.lastInsertRowid),
      username,
      message,
      createdAt
    };
  }

  public getRecentChat(limit = 20): ChatMessage[] {
    return (this.db
      .prepare("SELECT id, username, message, created_at FROM chat_messages ORDER BY id DESC LIMIT ?")
      .all(limit) as Array<{ id: number; username: string; message: string; created_at: number }>)
      .map((row) => ({
        id: row.id,
        username: row.username,
        message: row.message,
        createdAt: row.created_at
      }))
      .reverse();
  }

  private rowToPlayer(row: PlayerRow): PlayerRecord {
    return {
      username: row.username,
      level: row.level,
      xp: row.xp,
      currency: row.currency,
      lastHarvestAt: row.last_harvest_at,
      inventory: JSON.parse(row.inventory_json) as Inventory,
      producers: row.producers_json
        ? (JSON.parse(row.producers_json) as Producers)
        : makeEmptyProducers(),
      island: JSON.parse(row.island_json) as PlayerIsland,
      wheel: JSON.parse(row.wheel_json) as WheelState
    };
  }
}
