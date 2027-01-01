import { parseUrl } from '@/lib/parseUrl';

/** Which part of the site sent the visitor. It is the `utm_campaign` of the address. */
export type ReferralCampaign = 'search_results' | 'supported_bookstores';

const source = 'taiwan-ebook-lover';

/**
 * Adds the UTM parameters that tell a bookstore the visitor came from this site. The `Referer`
 * header says the same, but an in-app browser or a redirect can drop it. The rest of the address
 * stays as the bookstore wrote it, so the parameters are joined as text: `URLSearchParams` would
 * encode the whole query again. An address that already says where it came from stays as it is.
 */
export const withReferral = (address: string, campaign: ReferralCampaign): string => {
  const url = parseUrl(address);
  if (!url || !url.protocol.startsWith('http') || url.searchParams.has('utm_source')) {
    return address;
  }
  const hashAt = address.indexOf('#');
  const beforeHash = hashAt < 0 ? address : address.slice(0, hashAt);
  const hash = hashAt < 0 ? '' : address.slice(hashAt);
  const joint = !beforeHash.includes('?') ? '?' : /[?&]$/.test(beforeHash) ? '' : '&';
  return `${beforeHash}${joint}utm_source=${source}&utm_medium=referral&utm_campaign=${campaign}${hash}`;
};
