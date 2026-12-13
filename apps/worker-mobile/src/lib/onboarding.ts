import * as SecureStore from 'expo-secure-store';

const ONBOARDING_KEY = 'rozora_worker_onboarding_done';
const WELCOME_KEY = 'rozora_worker_welcome_seen';

export async function getWelcomeSeen(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(WELCOME_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export async function setWelcomeSeen(seen: boolean): Promise<void> {
  try {
    if (seen) {
      await SecureStore.setItemAsync(WELCOME_KEY, 'true');
    } else {
      await SecureStore.deleteItemAsync(WELCOME_KEY);
    }
  } catch {
    // Non-fatal if secure storage is temporarily unavailable
  }
}

export async function getOnboardingCompleted(): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(ONBOARDING_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingCompleted(completed: boolean): Promise<void> {
  try {
    if (completed) {
      await SecureStore.setItemAsync(ONBOARDING_KEY, 'true');
    } else {
      await SecureStore.deleteItemAsync(ONBOARDING_KEY);
    }
  } catch {
    // Non-fatal if secure storage is temporarily unavailable
  }
}
