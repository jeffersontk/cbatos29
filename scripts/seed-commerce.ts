import { closeDatabase } from '../src/lib/server/db';
import { seedCommerceDemo } from './lib/commerce-demo-seed';
try { console.log(seedCommerceDemo()); } finally { closeDatabase(); }
