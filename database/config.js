require('dotenv').config();

function getEnvVar(name, defaultValue) {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  if (typeof defaultValue === 'number') return parseInt(value, 10);
  if (typeof defaultValue === 'boolean') return value === 'true';
  return value;
}

module.exports = {
  development: {
    username: getEnvVar('DB_USERNAME', 'postgres'),
    password: getEnvVar('DB_PASSWORD', 'postgres'),
    database: getEnvVar('DB_DATABASE', 'reciprocity_db'),
    host: getEnvVar('DB_HOST', 'localhost'),
    port: getEnvVar('DB_PORT', 5432),
    dialect: 'postgres',
    migrationStorageTableName: 'sequelize_migrations',
    seederStorage: 'sequelize',
    seederStorageTableName: 'sequelize_seeds',
    logging: getEnvVar('NODE_ENV', 'development') === 'development' ? console.log("Development Mode") : false,
  },
  test: {
    username: getEnvVar('DB_USERNAME', 'postgres'),
    password: getEnvVar('DB_PASSWORD', 'postgres'),
    database: getEnvVar('DB_DATABASE', 'reciprocity_db_test'),
    host: getEnvVar('DB_HOST', 'localhost'),
    port: getEnvVar('DB_PORT', 5432),
    dialect: 'postgres',
    logging: false,
  },
  production: {
    username: getEnvVar('DB_USERNAME', 'postgres'),
    password: getEnvVar('DB_PASSWORD', 'postgres'),
    database: getEnvVar('DB_DATABASE', 'reciprocity_db'),
    host: getEnvVar('DB_HOST', 'localhost'),
    port: getEnvVar('DB_PORT', 5432),
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: getEnvVar('DB_SSL', false) ? {
        require: true,
        rejectUnauthorized: false,
      } : false,
    },
  },
};