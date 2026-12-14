import { defineConfig } from 'vite';
import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Exposes `import DATASETS from 'virtual:datasets'`: the paths of every .json file in public/data/,
// subfolders included (e.g. "target_words/bank_roberta-base_layer6_1842nodes.json").
// Drop new files in and the dataset picker shows them (the page reloads in dev).
const DATA_DIR = resolve(__dirname, 'public/data');
const ID = 'virtual:datasets', RID = '\0' + ID;

// Also exports OTHER_FILES: figures and tables (.html .png .jpg .svg .webp .csv) under public/data/,
// used by the "Projections by word" tab.
const listFiles = re => existsSync(DATA_DIR)
  ? readdirSync(DATA_DIR, { recursive: true })
      .map(f => String(f).replace(/\\/g, '/'))
      .filter(f => re.test(f))
      .sort()
  : [];

function datasets() {
  return {
    name: 'datasets-list',
    resolveId: id => (id === ID ? RID : null),
    load(id) {
      if (id !== RID) return null;
      return 'export default ' + JSON.stringify(listFiles(/\.json$/i)) + ';\n'
        + 'export const OTHER_FILES = ' + JSON.stringify(listFiles(/\.(html?|png|jpe?g|svg|webp|csv)$/i)) + ';';
    },
    configureServer(server) {
      server.watcher.add(DATA_DIR);
      let timer = null;
      const refresh = file => {
        if (!resolve(file).startsWith(DATA_DIR)) return;
        clearTimeout(timer);                 // copying hundreds of files = one reload, not hundreds
        timer = setTimeout(() => {
          const mod = server.moduleGraph.getModuleById(RID);
          if (mod) server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'full-reload' });
        }, 500);
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({ plugins: [datasets()] });
