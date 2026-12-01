import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./db/connection.js";
import { seedInitialTasks } from "./db/seed.js";

const PORT = Number(process.env.PORT ?? 4000);
const MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/kanban_board";

async function start() {
  await connectDatabase(MONGODB_URI);
  await seedInitialTasks();

  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
