import themes from 'devextreme/ui/themes';
import { enableProdMode } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import '@angular/compiler';

import { config as dxConfig } from 'devextreme/common';
import { environment } from './environments/environment';
import { AppConfig, setAppConfig } from './app/config/app-config';

// DevExpress license key. Must be set before any DevExtreme widget is created.
dxConfig({
  licenseKey:
    'ewogICJmb3JtYXQiOiAxLAogICJjdXN0b21lcklkIjogImZmNzk3MGZkLWFhZTEtNDA0Ny04NjZjLTBiNTJjZDBiMTYwMiIsCiAgIm1heFZlcnNpb25BbGxvd2VkIjogMjQyCn0=.M/05hOpeaOk7Qme/AUGPz6hJfNjpNxzc+z4JoUFTC5ZIuGy4+KFYtpwc0jW0IptZL+o4+IMs1xt2cspaRMkVYAZtiuc4vGXfXYpmlxXPnG4ghgoJPHUn+OtZZf5YlFLj21lOYQ==',
});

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
