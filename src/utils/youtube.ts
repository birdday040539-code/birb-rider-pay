export interface ParsedYouTubeResult {
  valid: boolean;
  videoId: string | null;
  embedUrl: string | null;
  watchUrl: string | null;
  error?: string;
}

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function parseYouTubeUrl(rawInput: string): ParsedYouTubeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      watchUrl: null,
      error: 'กรุณาวางลิงก์วิดีโอ YouTube ก่อนกดแสดงผล',
    };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      watchUrl: null,
      error: 'รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      watchUrl: null,
      error: 'อนุญาตเฉพาะลิงก์ HTTP/HTTPS จาก YouTube เท่านั้น',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      watchUrl: null,
      error: 'ลิงก์นี้ไม่ใช่โดเมนของ YouTube (รองรับ youtube.com และ youtu.be)',
    };
  }

  let videoId: string | null = null;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (seg) videoId = seg;
  } else {
    const vParam = parsed.searchParams.get('v');
    if (vParam) {
      videoId = vParam;
    } else {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        videoId = parts[1];
      }
    }
  }

  if (!videoId || !VIDEO_ID_REGEX.test(videoId)) {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      watchUrl: null,
      error: 'ไม่พบรหัสวิดีโอ YouTube ที่ถูกต้องในลิงก์นี้ (ต้องมีรหัสวิดีโอ 11 ตัวอักษร)',
    };
  }

  return {
    valid: true,
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}
