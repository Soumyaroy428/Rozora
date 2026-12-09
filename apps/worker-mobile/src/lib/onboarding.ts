import * as SecureStore from 'expo-secure-store';

const ONBOARDING_KEY = 'rozora_worker_onboarding_done';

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
