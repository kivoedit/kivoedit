// Must be the first import of the worker: loads .env before the database module connects.
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
