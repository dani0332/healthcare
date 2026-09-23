export type PlatformSetting = {
  key: string;
  group: string;
  label: string;
  description: string;
  type: 'number' | 'boolean' | 'string';
  unit: string | null;
  min: number | null;
  max: number | null;
  /** Requires the `settings.clinical` permission, not just `settings.write`. */
  clinical: boolean;
  restartRequired: boolean;
  defaultValue: number | boolean | string;
  value: number | boolean | string;
  isOverridden: boolean;
  updatedAt: string | null;
  updatedByEmail: string | null;
};

export type PlatformSettingsResponse = {
  groups: { group: string; settings: PlatformSetting[] }[];
};

export type FeatureFlag = {
  key: string;
  group: string;
  label: string;
  description: string;
  /** What users lose when this is switched off. Shown before a destructive toggle. */
  impact: string;
  defaultEnabled: boolean;
  enabled: boolean;
  isOverridden: boolean;
  updatedAt: string | null;
  updatedByEmail: string | null;
};

export type FeatureFlagsResponse = {
  flags: FeatureFlag[];
};
