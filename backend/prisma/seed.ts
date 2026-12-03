import 'dotenv/config';
import { resetDevelopmentData } from './seed-operations.js';
import { runGuardedSeed } from './seed-runner.js';

void runGuardedSeed('development', resetDevelopmentData);
