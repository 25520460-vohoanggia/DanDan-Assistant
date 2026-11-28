import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 4000);
const { app, db } = await createApp();

app.listen(PORT, () => {
  console.log(`Life OS Backend (Stage 1) listening on http://localhost:${PORT} [db=${db.dialect}]`);
});
