export interface PagesEnv {
  GITHUB_TOKEN?: string;
}

export interface PagesEventContext<Env = PagesEnv> {
  request: Request;
  env: Env;
  waitUntil: (promise: Promise<unknown>) => void;
}
