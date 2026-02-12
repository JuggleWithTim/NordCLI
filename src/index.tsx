import React from "react";
import { render } from "ink";
import { App } from "./client/App.js";
import { PlayerRepository } from "./server/db.js";
import { GameService } from "./server/game-service.js";
import { SocialService } from "./server/social-service.js";

const usernameFromSsh = process.env.SSH_USER ?? process.env.USER ?? "";
const dbPath = process.env.GAME_DB_PATH ?? "./data/game.sqlite";

const repo = new PlayerRepository(dbPath);
const gameService = new GameService(repo);
const socialService = new SocialService(repo);

render(<App gameService={gameService} socialService={socialService} defaultUsername={usernameFromSsh} />);
