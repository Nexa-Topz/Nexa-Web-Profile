import type {
  ContactMessage,
  MediaAsset,
  PortfolioConfig,
  StudioStatus,
} from '../types/portfolio.ts';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchPortfolio(): Promise<PortfolioConfig> {
  const res = await fetch('/api/portfolio', { cache: 'no-store' });
  return parseJson<PortfolioConfig>(res);
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ id: string; ok: boolean }> {
  const res = await fetch('/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function checkSecretPath(segment: string): Promise<boolean> {
  const res = await fetch(`/api/studio/check-path?segment=${encodeURIComponent(segment)}`);
  if (!res.ok) return false;
  const data = (await res.json()) as { matched?: boolean };
  return Boolean(data.matched);
}

export async function fetchStudioStatus(): Promise<Omit<StudioStatus, 'studioPath'>> {
  const res = await fetch('/api/studio/status', { cache: 'no-store' });
  return parseJson(res);
}

export async function setupStudioPassword(password: string): Promise<{ token: string }> {
  const res = await fetch('/api/studio/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return parseJson(res);
}

export async function loginStudio(password: string): Promise<{ token: string }> {
  const res = await fetch('/api/studio/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return parseJson(res);
}

export async function fetchStudioMe(token: string): Promise<StudioStatus> {
  const res = await fetch('/api/studio/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function savePortfolio(
  token: string,
  config: PortfolioConfig,
): Promise<PortfolioConfig> {
  const res = await fetch('/api/studio/portfolio', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(config),
  });
  return parseJson(res);
}

export async function resetPortfolio(token: string): Promise<PortfolioConfig> {
  const res = await fetch('/api/studio/portfolio/reset', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function changeStudioPassword(
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean }> {
  const res = await fetch('/api/studio/password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJson(res);
}

export async function fetchMessages(token: string): Promise<ContactMessage[]> {
  const res = await fetch('/api/studio/messages', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function setMessageRead(
  token: string,
  id: string,
  read: boolean,
): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/studio/messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ read }),
  });
  return parseJson(res);
}

export async function removeMessage(token: string, id: string): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/studio/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function fetchMediaAssets(token: string): Promise<MediaAsset[]> {
  const res = await fetch('/api/studio/media', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}

export async function uploadMediaAsset(
  token: string,
  name: string,
  dataUrl: string,
): Promise<MediaAsset> {
  const res = await fetch('/api/studio/media', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, dataUrl }),
  });
  return parseJson(res);
}

export async function removeMediaAsset(token: string, id: string): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/studio/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res);
}
