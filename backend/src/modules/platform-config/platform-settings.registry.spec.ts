import {
  PLATFORM_SETTING_DEFINITIONS,
  getSettingDefinition,
  isKnownSettingKey,
  validateSettingValue,
} from './platform-settings.registry';

describe('platform settings registry', () => {
  it('has no duplicate keys', () => {
    const keys = PLATFORM_SETTING_DEFINITIONS.map((definition) => definition.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every setting a label, description, and group for the console', () => {
    for (const definition of PLATFORM_SETTING_DEFINITIONS) {
      expect(definition.label.length).toBeGreaterThan(0);
      expect(definition.description.length).toBeGreaterThan(0);
      expect(definition.group.length).toBeGreaterThan(0);
    }
  });

  it('gives every numeric setting a default that sits inside its own bounds', () => {
    for (const definition of PLATFORM_SETTING_DEFINITIONS.filter((item) => item.type === 'number')) {
      const result = validateSettingValue(definition, definition.defaultValue);
      expect({ key: definition.key, ok: result.ok }).toEqual({ key: definition.key, ok: true });
    }
  });

  it('gives every numeric setting a min below its max', () => {
    for (const definition of PLATFORM_SETTING_DEFINITIONS.filter((item) => item.type === 'number')) {
      if (definition.min !== undefined && definition.max !== undefined) {
        expect({ key: definition.key, ordered: definition.min < definition.max }).toEqual({
          key: definition.key,
          ordered: true,
        });
      }
    }
  });

  it('recognises known keys and rejects anything else', () => {
    expect(isKnownSettingKey('search.result_limit')).toBe(true);
    expect(isKnownSettingKey('search.result_limitt')).toBe(false);
  });
});

describe('validateSettingValue', () => {
  const numeric = getSettingDefinition('search.result_limit')!;

  it('accepts a value inside the range', () => {
    expect(validateSettingValue(numeric, 25)).toEqual({ ok: true, value: 25 });
  });

  it('coerces a numeric string, since form inputs submit text', () => {
    expect(validateSettingValue(numeric, '25')).toEqual({ ok: true, value: 25 });
  });

  it('rejects a value below the minimum', () => {
    const result = validateSettingValue(numeric, 1);
    expect(result.ok).toBe(false);
  });

  it('rejects a value above the maximum', () => {
    const result = validateSettingValue(numeric, 100000);
    expect(result.ok).toBe(false);
  });

  it('rejects text that is not a number', () => {
    expect(validateSettingValue(numeric, 'lots').ok).toBe(false);
  });

  it('rejects NaN and Infinity rather than storing them', () => {
    expect(validateSettingValue(numeric, Number.NaN).ok).toBe(false);
    expect(validateSettingValue(numeric, Number.POSITIVE_INFINITY).ok).toBe(false);
  });

  it('parses boolean settings from checkbox-style strings', () => {
    const flagLike = { ...numeric, type: 'boolean' as const, defaultValue: true };
    expect(validateSettingValue(flagLike, 'true')).toEqual({ ok: true, value: true });
    expect(validateSettingValue(flagLike, 'false')).toEqual({ ok: true, value: false });
    expect(validateSettingValue(flagLike, 'yes').ok).toBe(false);
  });

  it('trims string settings and refuses empty ones', () => {
    const stringLike = { ...numeric, type: 'string' as const, defaultValue: 'x', min: undefined, max: undefined };
    expect(validateSettingValue(stringLike, '  hello  ')).toEqual({ ok: true, value: 'hello' });
    expect(validateSettingValue(stringLike, '   ').ok).toBe(false);
  });
});
