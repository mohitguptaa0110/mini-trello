import { config } from "./config/env";
import { createApp } from "./app";

const app = createApp();

// Start server
app.listen(config.port, () => {
  console.log("server is running");
});
