import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';

const port = Number(process.env.PORT || 5000);
try {
  await connectDatabase();
  app.listen(port, () => console.log(`Menuvo API listening on port ${port}`));
} catch (error) {
  console.error('Server startup failed:', error.message);
  process.exit(1);
}