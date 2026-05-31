import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../config/database.config';
import { processEnvConfig } from '../config/environment';

const AppDataSource = new DataSource(buildDataSourceOptions(processEnvConfig));

export default AppDataSource;
