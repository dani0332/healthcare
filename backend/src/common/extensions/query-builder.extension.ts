import { Logger } from '@nestjs/common';
import { SelectQueryBuilder } from 'typeorm';

const logger = new Logger('QueryDebugger');

declare module 'typeorm' {
  interface SelectQueryBuilder<Entity> {
    /** Logs the query with params inlined, for copy-pasting into a SQL client. Debug only — never build a real query this way. */
    logQuery(): this;
  }
}

SelectQueryBuilder.prototype.logQuery = function () {
  const [sql, parameters] = this.getQueryAndParameters();

  let index = 0;
  const fullQuery = sql.replace(/\?|\$\d+/g, () => {
    const val = parameters[index++];
    if (val instanceof Date) return `'${val.toISOString()}'`;
    if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
    if (val === null || val === undefined) return 'NULL';
    return String(val);
  });

  logger.debug(`\n${fullQuery}`);
  return this;
};
