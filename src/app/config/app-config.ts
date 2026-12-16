export interface AppConfig {
  LMS_API_BASE_URL: string;
}

let appConfig: AppConfig = {
  LMS_API_BASE_URL: '',
};

export function setAppConfig(config: Partial<AppConfig>): void {
  appConfig = {
    LMS_API_BASE_URL: config.LMS_API_BASE_URL ?? '',
  };
}

export function getAppConfig(): AppConfig {
  return appConfig;
}
