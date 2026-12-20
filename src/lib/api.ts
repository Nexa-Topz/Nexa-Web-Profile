import type {
  ContactMessage,
  MediaAsset,
  PortfolioConfig,
  StudioStatus,
} from '../types/portfolio.ts';

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

export function isValidPortfolioConfig(value: unknown): value is PortfolioConfig {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const theme = v.theme as Record<string, unknown> | undefined;
  const colors = theme?.colors as Record<string, unknown> | undefined;
  return Boolean(
    v.identity &&
      typeof v.identity === 'object' &&
      v.sections &&
      typeof v.sections === 'object' &&
      v.motion &&
      typeof v.motion === 'object' &&
      theme &&
      typeof theme === 'object' &&
      colors &&
      typeof colors === 'object' &&
      typeof colors.background === 'string' &&
      typeof colors.accent === 'string' &&
      Array.isArray(v.projects) &&
      Array.isArray(v.skills) &&
      Array.isArray(v.contactLinks) &&
      Array.isArray(v.stats),
  );
}

async function parseJson<T>(res: Response): Promise<T> {
  if (!isJsonResponse(res)) {
    if (!res.ok) {
      throw new Error(`Request failed (${res.status})`);
    }
    throw new Error('Backend API is not connected on this deployment.');
  }
  let data: (T & { error?: string }) | null = null;
  try {
    data = (await res.json()) as T & { error?: string };
  } catch {
    throw new Error(`Invalid server response (${res.status})`);
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  if (data === null || typeof data !== 'object') {
    throw new Error('Empty server response.');
  }
  return data;
}

export async function fetchPortfolio(): Promise<PortfolioConfig> {
  const res = await fetch('/api/portfolio', { cache: 'no-store' });
  const data = await parseJson<unknown>(res);
  if (!isValidPortfolioConfig(data)) {
    throw new Error('Invalid portfolio data.');
  }
  return data;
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
  try {
    const res = await fetch(`/api/studio/check-path?segment=${encodeURIComponent(segment)}`);
    if (!res.ok || !isJsonResponse(res)) return false;
    const data = (await res.json()) as { matched?: boolean };
    return Boolean(data?.matched);
  } catch {
    return false;
  }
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
