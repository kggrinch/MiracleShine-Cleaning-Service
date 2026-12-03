import 'dotenv/config';
import { seedDemoData } from './seed-operations.js';
import { runGuardedSeed } from './seed-runner.js';

void runGuardedSeed('demo', seedDemoData);
