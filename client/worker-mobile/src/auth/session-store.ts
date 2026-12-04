import { type RozoraApiClient, type WorkerUser } from '../api/client.js';

export interface SessionState {
  accessToken: string | null;
  refreshToken: string | null;
  user: WorkerUser | null;
  isAuthenticated: boolean;
}

export class SessionStore {
  private state: SessionState = {
    accessToken: null,
    refreshToken: null,
    user: null,
    isAuthenticated: false,
  };

  constructor(private readonly apiClient: RozoraApiClient) {}

  getState(): SessionState {
    return { ...this.state };
  }

  signIn(input: { accessToken: string; refreshToken: string; user: WorkerUser }): SessionState {
    this.apiClient.setAccessToken(input.accessToken);
    this.state = {
      accessToken: input.accessToken,
      refreshToken: input.refreshToken,
      user: input.user,
      isAuthenticated: true,
    };
    return this.getState();
  }

  signOut(): SessionState {
    this.apiClient.setAccessToken(null);
    this.state = {
      accessToken: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
    };
    return this.getState();
  }
}
