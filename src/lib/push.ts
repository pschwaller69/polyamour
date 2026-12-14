'use client';
import { call } from './api';

let vapid: string | null = null;
async function publicKey(): Promise<string> {
  if (vapid === null) vapid = (await call<{ key: string | null }>('pushConfig').catch(() => ({ key: null }))).key ?? '';
  return vapid;
}

export const pushAvailable = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushAvailable()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function enablePush(): Promise<void> {
  const key = pushAvailable() ? await publicKey() : '';
  if (!key) throw new Error('Les notifications ne sont pas disponibles sur cet appareil. Sur iPhone, installe d’abord l’application sur l’écran d’accueil.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications refusées dans les réglages du navigateur.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
  const json = sub.toJSON();
  await call('pushSubscribe', { endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' });
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await call('pushUnsubscribe', { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe();
}
