import themes from 'devextreme/ui/themes';
import { enableProdMode } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import '@angular/compiler';

import { environment } from './environments/environment';
import { AppConfig, setAppConfig } from './app/config/app-config';

if (environment.production) {
  enableProdMode();
}

const configPath = environment.production
  ? 'assets/prod.json'
  : 'assets/local.json';

fetch(configPath)
  .then((response) => {
    if (!response.ok) {
      throw new Error(`Failed to load ${configPath} (${response.status})`);
    }
    return response.json() as Promise<Partial<AppConfig>>;
  })
  .then((config) => {
    setAppConfig(config);
    return import('./app/app.module');
  })
  .then(({ AppModule }) => {
    themes.initialized(() => {
      platformBrowserDynamic()
        .bootstrapModule(AppModule)
        .catch((err) => console.error(err));
    });
  })
  .catch((err) => {
    console.error('Failed to initialize application config:', err);
  });
