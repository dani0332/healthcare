export function readSearchParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

export function safeInternalPath(value: string | undefined) {
  const trimmed = value?.trim() ?? '';

  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return undefined;
  }

  if (trimmed.includes('://')) {
    return undefined;
  }

  return trimmed;
}
