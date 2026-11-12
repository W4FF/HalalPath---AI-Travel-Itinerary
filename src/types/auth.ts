export interface AuthUser {
  id: string;
  username: string;
  email: string;
  avatarDataUrl?: string | null;
}

export const GUEST_USER: AuthUser = {
  id: 'guest',
  username: 'Traveler',
  email: 'guest@halalpath.local',
};

