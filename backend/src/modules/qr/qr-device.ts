/**
 * Coarse device description for the LunaTag access email, derived from the user-agent.
 *
 * Deliberately vague. The owner is reading an alarming email about their parent's medical data,
 * and "an iPhone" is all the certainty a user-agent string can honestly support — it is
 * self-reported by the client and trivially spoofed. Anything more precise (browser versions,
 * OS builds) would add no value to that reader and would imply a confidence we do not have.
 *
 * Order matters: iPad must be tested before the generic Mac check, because iPadOS reports itself
 * as a Macintosh, and Android must be tested before Linux for the same reason.
 */
export function describeDeviceFromUserAgent(userAgent: string | null | undefined): string {
  const value = userAgent?.trim();

  if (!value) {
    return 'an unrecognised device';
  }

  const ua = value.toLowerCase();

  if (ua.includes('ipad')) {
    return 'an iPad';
  }

  if (ua.includes('iphone')) {
    return 'an iPhone';
  }

  if (ua.includes('android')) {
    return ua.includes('mobile') ? 'an Android phone' : 'an Android tablet';
  }

  if (ua.includes('windows')) {
    return 'a Windows computer';
  }

  if (ua.includes('macintosh') || ua.includes('mac os')) {
    return 'a Mac';
  }

  if (ua.includes('cros')) {
    return 'a Chromebook';
  }

  if (ua.includes('linux')) {
    return 'a Linux computer';
  }

  return 'an unrecognised device';
}
