import { parse } from 'tldts';

export const bioContainsLink = (bio: string): boolean => {
  const text = bio.normalize('NFKC').replace(/[。｡]/gu, '.');

  if (
    /\b(?:https?|ftps?|mailto):|(?:^|[\s([<])\/\/\S|\[[^\]\n]+\]\s*\(|<a\b[^>]*\bhref\s*=/iu.test(
      text,
    )
  ) {
    return true;
  }

  return text.split(/[^\p{L}\p{N}.-]+/u).some((part) => {
    const hostname = part.replace(/^\.+|\.+$/g, '');
    if (!hostname.includes('.')) {
      return false;
    }
    if (/^www\./i.test(hostname)) {
      return true;
    }
    const { domain, isIcann, isPrivate, isIp } = parse(hostname, {
      allowPrivateDomains: true,
    });
    return isIp === true || Boolean(domain && (isIcann || isPrivate));
  });
};
