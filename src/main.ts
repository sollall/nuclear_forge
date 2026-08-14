import "./style.css";
import { Game } from "./game/Game";
import { Hud } from "./ui/Hud";

async function bootstrap() {
  const app = document.getElementById("app")!;
  const gameRoot = document.createElement("div");
  gameRoot.id = "game-root";
  app.appendChild(gameRoot);

  const game = await Game.create(gameRoot);
  new Hud(game, app);
}

bootstrap();
