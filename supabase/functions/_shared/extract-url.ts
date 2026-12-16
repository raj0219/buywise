import { extractFromHtml, failedExtraction, type Extraction } from './extract.ts';
import { FetchBlocked, safeFetchHtml } from './safe-fetch.ts';

/** Fetch + parse, never throws for store-side problems: returns a partial extraction with a message. */
export async function extractUrl(url: string): Promise<Extraction> {
  try {
    const { html, finalUrl, status } = await safeFetchHtml(url);
    if (status === 403 || status === 429 || status === 503) {
      const e = extractFromHtml(html, finalUrl, url);
      if (e.complete) return e; // some stores send metadata with a 403
      return { ...e, message: 'This store blocked automatic reading. The link is saved — add the details yourself.' };
    }
    if (status >= 400) return failedExtraction(url, `The store returned an error (${status}). The link is saved — add the details yourself.`);
    return extractFromHtml(html, finalUrl, url);
  } catch (e) {
    if (e instanceof FetchBlocked) throw e; // unsafe or invalid URL: refuse
    return failedExtraction(url, 'We couldn’t reach this store right now. The link is saved — add the details yourself.');
  }
}
