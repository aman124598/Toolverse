import { Capacitor } from '@capacitor/core';

// Helpers to provide a unified mobile/native API surface.
// When running inside a Capacitor app these use native plugins;
// otherwise they fall back to browser APIs.

export function isCapacitor(): boolean {
  return Capacitor.isNativePlatform();
}

async function blobToBase64(data: Blob | Uint8Array | ArrayBuffer): Promise<string> {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const parts = result.split(',');
      resolve(parts[1] ?? '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (isCapacitor()) {
      const { Clipboard } = await import('@capacitor/clipboard');
      await Clipboard.write({ string: text });
      return true;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const previous = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    try {
      ta.select();
      if (document.execCommand('copy')) return true;
    } finally {
      ta.remove();
      if (previous instanceof HTMLElement) previous.focus();
    }
  } catch {
    // Permission denied or clipboard unavailable.
  }
  window.alert('Clipboard unavailable. Select the result and copy it manually.');
  return false;
}

export async function storageSet(key: string, value: string): Promise<void> {
  if (isCapacitor()) {
    const { Preferences } = await import('@capacitor/preferences');
    await Preferences.set({ key, value });
    return;
  }
  localStorage.setItem(key, value);
}

export async function storageGet(key: string): Promise<string | null> {
  if (isCapacitor()) {
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key });
    return value ?? null;
  }
  return localStorage.getItem(key);
}

export async function saveFile(data: Blob | Uint8Array | ArrayBuffer, filename: string): Promise<void> {
  if (isCapacitor()) {
    const base64 = await blobToBase64(data);
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const { uri } = await Filesystem.writeFile({
      path: filename, data: base64, directory: Directory.Cache,
    });
    await Share.share({ title: filename, files: [uri] });
    return;
  }

  const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

export async function openUrl(url: string): Promise<void> {
  if (isCapacitor()) {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    } catch (e) {
      // fallback
    }
  }
  window.open(url, '_blank');
}

export default {
  isCapacitor,
  copyText,
  storageSet,
  storageGet,
  saveFile,
  openUrl,
};
