export class ApiUnavailableError extends Error {
  constructor(message = 'Backend API mavjud emas') {
    super(message);
    this.name = 'ApiUnavailableError';
  }
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new ApiUnavailableError();
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiUnavailableError();
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || `So‘rov xatosi (${response.status})`);
  }
  return payload as T;
}
