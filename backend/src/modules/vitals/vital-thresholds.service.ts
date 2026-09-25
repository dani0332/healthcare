import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PlatformSettingsService } from '../platform-config/platform-settings.service';
import { VitalThresholds, setActiveVitalThresholds } from './vitals.classification';

const SETTING_KEYS: Record<keyof VitalThresholds, string> = {
  bpCrisisSystolic: 'clinical.bp.crisis_systolic',
  bpCrisisDiastolic: 'clinical.bp.crisis_diastolic',
  bpStage2Systolic: 'clinical.bp.stage2_systolic',
  bpStage2Diastolic: 'clinical.bp.stage2_diastolic',
  bpStage1Systolic: 'clinical.bp.stage1_systolic',
  bpStage1Diastolic: 'clinical.bp.stage1_diastolic',
  bpElevatedSystolic: 'clinical.bp.elevated_systolic',
  glucoseLowMgDl: 'clinical.glucose.low_mgdl',
  glucoseFastingNormalMaxMgDl: 'clinical.glucose.fasting_normal_max_mgdl',
  glucoseFastingPreMaxMgDl: 'clinical.glucose.fasting_pre_max_mgdl',
  glucoseRandomNormalMaxMgDl: 'clinical.glucose.random_normal_max_mgdl',
  glucoseRandomPreMaxMgDl: 'clinical.glucose.random_pre_max_mgdl',
};

/**
 * Keeps `classifyVital`'s thresholds in step with the admin console.
 *
 * Pushes rather than pulls, because `classifyVital` is synchronous and called from a mapper
 * that runs per row — awaiting a settings read there would turn one list request into dozens
 * of round trips. A refresh loop on the same cadence as the settings cache keeps the two
 * consistent without that cost.
 */
@Injectable()
export class VitalThresholdsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VitalThresholdsService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly settingsService: PlatformSettingsService) {}

  async onModuleInit() {
    await this.refresh();

    const intervalMs = await this.settingsService.getNumber('platform.settings_cache_ttl_ms').catch(() => 30_000);
    this.timer = setInterval(() => void this.refresh(), Math.max(5_000, intervalMs));
    // Never hold the event loop open for a config refresh.
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async refresh() {
    try {
      const entries = await Promise.all(
        (Object.keys(SETTING_KEYS) as (keyof VitalThresholds)[]).map(
          async (field) => [field, await this.settingsService.getNumber(SETTING_KEYS[field])] as const,
        ),
      );

      setActiveVitalThresholds(Object.fromEntries(entries) as VitalThresholds);
    } catch (error) {
      // Leaves the clinical defaults in place, which is the only safe direction to fail.
      this.logger.error(`Could not load clinical thresholds; keeping defaults: ${(error as Error).message}`);
    }
  }
}
