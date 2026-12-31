// Prints the Labs with playable exercises as JSON. CI runs one job per Lab.
import { loadCatalog } from '../src/catalog.js';

const { labs } = await loadCatalog(process.env.STACKQUEST_REPO ?? '/repo');
console.log(JSON.stringify(labs.filter((l) => l.exercises.some((e) => e.playable)).map((l) => l.id)));
