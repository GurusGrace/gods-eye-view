/**
 * Turn a Google Photorealistic 3D Tiles failure into the cause and the one
 * action that fixes it. Pure text matching: no network, no secrets.
 *
 * @param {string} message raw provider or SDK error text
 * @returns {{code: string, title: string, action: string}}
 */
export function describePhotorealFailure(message = '') {
  const text = String(message || '').trim();
  if (!text) {
    return {
      code: 'unknown',
      title: 'Google 3D Tiles unavailable',
      action: 'Open the browser console for the provider response.',
    };
  }
  if (/tile method.*blocked|GetRootTileset.*blocked/i.test(text)) {
    return {
      code: 'api-not-enabled',
      title: 'Google refused 3D Tiles for this key',
      action:
        'In Google Cloud Console, enable Map Tiles API for the project, add it to the key, and confirm billing is linked. Then reload.',
    };
  }
  if (/referer|referrer/i.test(text)) {
    return {
      code: 'referrer',
      title: 'Key referrer restriction blocks this page',
      action: 'Add this page origin to the key’s allowed HTTP referrers.',
    };
  }
  if (/quota|rate limit|too many|429/i.test(text)) {
    return {
      code: 'quota',
      title: 'Google 3D Tiles quota reached',
      action: 'Wait for the daily quota to reset, or raise it in Google Cloud Console.',
    };
  }
  if (/billing/i.test(text)) {
    return {
      code: 'billing',
      title: 'Billing is not linked to this project',
      action: 'Link a billing account to the Google Cloud project.',
    };
  }
  if (/api key not valid|invalid.*key|key.*invalid/i.test(text)) {
    return {
      code: 'key-invalid',
      title: 'Google rejected the API key',
      action: 'Check the key in .env matches the one in Google Cloud Console.',
    };
  }
  return {
    code: 'other',
    title: 'Google 3D Tiles unavailable',
    action: text.slice(0, 140),
  };
}
