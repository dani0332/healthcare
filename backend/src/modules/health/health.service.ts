import { Injectable } from '@nestjs/common';
import { getEnvironment } from '../../config/environment';

@Injectable()
export class HealthService {
  /**
   * Reports which deployment answered, alongside liveness.
   *
   * Worth having because the AWS names do not tell you: the cluster called `staging` runs
   * production. Hitting /health and reading `environment` is the quickest way to be certain
   * what you are actually pointed at before running anything destructive.
   */
  check() {
    const env = getEnvironment();

    return {
      status: 'ok',
      environment: env.appEnvironment,
      timestamp: new Date().toISOString(),
    };
  }
}
