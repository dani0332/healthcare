import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FeatureFlagsService } from './feature-flags.service';

/**
 * Unauthenticated read of the flag states.
 *
 * The web app uses this to hide what the API would refuse anyway. It exposes only the flag
 * keys and booleans already inferable from the UI's behaviour — never the settings registry,
 * which carries limits and thresholds that are nobody's business but an admin's.
 */
@ApiTags('feature-flags')
@Controller('feature-flags')
export class FeatureFlagsPublicController {
  constructor(private readonly featureFlagsService: FeatureFlagsService) {}

  @Get()
  getFlags() {
    return this.featureFlagsService.publicSnapshot();
  }
}
