import { describeDeviceFromUserAgent } from './qr-device';

describe('describeDeviceFromUserAgent', () => {
  it('names common phones', () => {
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15')).toBe('an iPhone');
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36')).toBe('an Android phone');
  });

  it('distinguishes Android tablets from phones by the Mobile token', () => {
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 Safari/537.36')).toBe('an Android tablet');
  });

  // iPadOS reports itself as a Macintosh, so order of checks is load-bearing, not cosmetic.
  it('reports an iPad as an iPad rather than a Mac', () => {
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15')).toBe('an iPad');
  });

  // Android user-agents carry "Linux"; the Linux branch must not claim them.
  it('reports an Android device as Android rather than Linux', () => {
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (Linux; Android 12; moto g) Mobile Safari/537.36')).toBe('an Android phone');
  });

  it('names desktop platforms', () => {
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('a Windows computer');
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('a Mac');
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)')).toBe('a Chromebook');
    expect(describeDeviceFromUserAgent('Mozilla/5.0 (X11; Ubuntu; Linux x86_64)')).toBe('a Linux computer');
  });

  it('falls back rather than guessing when the header is missing or unknown', () => {
    expect(describeDeviceFromUserAgent(null)).toBe('an unrecognised device');
    expect(describeDeviceFromUserAgent('   ')).toBe('an unrecognised device');
    expect(describeDeviceFromUserAgent('curl/8.21.0')).toBe('an unrecognised device');
  });
});
