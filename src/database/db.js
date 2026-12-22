import "../lib/dotenv.js";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import configdb from "./init.js";
import * as schema from "./schema/index.js";

const pool = new Pool(configdb);
const db = drizzle(pool, {
  schema,
});

export default db;
