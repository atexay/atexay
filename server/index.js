import express from 'express';
import path from 'node:path';
import { getConfig } from './config.js';
import { createApp } from './app.js';

const config = getConfig();
const app = createApp({ config });

if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(config.rootDir, 'dist');
  app.use(express.static(distPath));
  app.get('*splat', (_request, response) => {
    response.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(config.port, config.host, () => {
  console.log(`WeightStock is running at http://${config.host}:${config.port}`);
});
