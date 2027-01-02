import { supabase } from '../lib/supabase';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayStandalone = window.matchMedia('(display-mode: standalone)').matches;
  return !navStandalone && !displayStandalone;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function subscribeToPush(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('這個瀏覽器不支援推播通知');
  }

  const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim();
  if (!vapidPublicKey) {
    throw new Error('尚未設定推播公鑰（VITE_VAPID_PUBLIC_KEY）');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    if (permission === 'denied') {
      throw new Error('通知已被封鎖，請到手機或瀏覽器的設定裡，允許旅保通傳送通知');
    }
    throw new Error('尚未取得通知權限，請允許通知後再試');
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    throw new Error('請先登入後再開啟推播通知');
  }

  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const subscription =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }));

  const json = subscription.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    if (!existing) {
      await subscription.unsubscribe().catch(() => {});
    }
    throw new Error('無法取得完整的推播訂閱金鑰，請稍後再試');
  }

  const { error: upsertError } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh,
      auth,
    },
    { onConflict: 'endpoint' }
  );

  if (upsertError) {
    if (!existing) {
      await subscription.unsubscribe().catch(() => {});
    }
    throw new Error(`儲存推播訂閱失敗：${upsertError.message}`);
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint);

  if (error) {
    throw new Error(`移除推播訂閱失敗：${error.message}`);
  }

  await subscription.unsubscribe();
}

export async function cleanupPushOnSignOut(): Promise<void> {
  try {
    const subscription = await getCurrentPushSubscription();
    if (!subscription) return;
    await supabase
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', subscription.endpoint);
    await subscription.unsubscribe();
  } catch {
    // Best-effort cleanup during sign-out
  }
}

export async function sendTestPushNotification(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('這個瀏覽器不支援推播通知');
  }
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('旅保通測試通知', {
    body: '看到這則通知，代表推播設定成功',
    icon: '/pwa-192x192.png',
  });
}
