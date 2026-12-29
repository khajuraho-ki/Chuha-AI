import { Capacitor, registerPlugin } from '@capacitor/core';

export const PERMISSIONS_PROMPTED_KEY = 'chuha_ai_permissions_prompted_v1';

export interface StudioPermissionStatus {
  internet: boolean;
  microphone: boolean;
  media: boolean;
  allGranted: boolean;
}

interface ChuhaPermissionsPlugin {
  checkStudioPermissions(): Promise<StudioPermissionStatus>;
  requestStudioPermissions(): Promise<StudioPermissionStatus>;
}

const NativePermissions = registerPlugin<ChuhaPermissionsPlugin>('ChuhaPermissions');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function hasPromptedPermissions(): boolean {
  try {
    return localStorage.getItem(PERMISSIONS_PROMPTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPermissionsPrompted(): void {
  try {
    localStorage.setItem(PERMISSIONS_PROMPTED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export async function checkStudioPermissions(): Promise<StudioPermissionStatus> {
  if (isNativeAndroid()) {
    try {
      return await NativePermissions.checkStudioPermissions();
    } catch {
      // fall through to browser check
    }
  }

  const internet = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let microphone = false;
  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    try {
      const res = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      microphone = res.state === 'granted';
    } catch {
      microphone = false;
    }
  }
  // Browser handles downloads through standard save dialogs with no separate storage permission
  const media = true;

  return {
    internet,
    microphone,
    media,
    allGranted: internet && microphone && media,
  };
}

export async function requestStudioPermissions(): Promise<StudioPermissionStatus> {
  if (isNativeAndroid()) {
    try {
      const status = await NativePermissions.requestStudioPermissions();
      markPermissionsPrompted();
      return status;
    } catch {
      // fall through to web request
    }
  }

  const internet = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let microphone = false;

  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      microphone = true;
    } catch {
      microphone = false;
    }
  }

  markPermissionsPrompted();
  return {
    internet,
    microphone,
    media: true,
    allGranted: internet && microphone,
  };
}
