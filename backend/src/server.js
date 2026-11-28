import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 4000);

try {
  const { app, db, scheduler } = await createApp();
  if (process.env.DISABLE_BACKGROUND_JOBS !== 'true') {
    scheduler.start();
  }
  app.listen(PORT, () => {
    console.log(
      `Life OS Backend (Stage 2) listening on http://localhost:${PORT} [db=${db.mode}, jobs=${scheduler.getStatus().running ? 'on' : 'off'}]`
    );
  });
} catch (err) {
  console.error('\n[Backend Startup Error]', err.message);
  console.error(err);
  process.exit(1);
}
