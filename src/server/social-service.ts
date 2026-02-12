import type { PlayerRecord } from "../shared/game.js";
import { PlayerRepository, type ChatMessage } from "./db.js";

export class SocialService {
  public constructor(private readonly repo: PlayerRepository) {}

  public listPlayers(currentUsername: string): string[] {
    return this.repo.listUsernames(200).filter((name) => name !== currentUsername);
  }

  public visitIsland(username: string): PlayerRecord | undefined {
    return this.repo.getExisting(username);
  }

  public postGlobalChat(username: string, message: string): ChatMessage {
    return this.repo.addChatMessage(username, message.trim());
  }

  public getRecentGlobalChat(limit = 30): ChatMessage[] {
    return this.repo.getRecentChat(limit);
  }
}
