// sequelize.config.js
'use strict';
require('dotenv').config();

/** Robust env reader with types + fallbacks */
function getEnvVar(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;

  if (typeof defaultValue === 'number') {
    const n = parseInt(raw, 10);
    return Number.isNaN(n) ? defaultValue : n;
  }

  if (typeof defaultValue === 'boolean') {
    const val = String(raw).toLowerCase().trim();
    return val === 'true' || val === '1' || val === 'yes' || val === 'y';
  }

  return raw;
}

/** Common base across environments */
const base = {
  dialect: 'postgres',
  // let Sequelize create snake_case columns like created_at automatically
  define: {
    underscored: true,
    timestamps: true,
  },
  // better defaults for prod-ish loads
  pool: {
    max: getEnvVar('DB_POOL_MAX', 10),
    min: getEnvVar('DB_POOL_MIN', 0),
    idle: getEnvVar('DB_POOL_IDLE', 10000),
    acquire: getEnvVar('DB_POOL_ACQUIRE', 30000),
  },
  // store migrations/seeds in DB tables
  migrationStorage: 'sequelize',
  migrationStorageTableName: 'sequelize_migrations',
  seederStorage: 'sequelize',
  seederStorageTableName: 'sequelize_seeds',
  timezone: getEnvVar('DB_TZ', 'UTC'), // keep timestamps consistent
};

const useDbUrl = !!process.env.DATABASE_URL;

// Build SSL options for prod if needed
const wantSSL = getEnvVar('DB_SSL', false);
const isLocalhost = ['localhost', '127.0.0.1'].includes(getEnvVar('DB_HOST', 'localhost'));

const prodDialectOptions = wantSSL && !isLocalhost
  ? {
      ssl: {
        require: true,
        rejectUnauthorized: getEnvVar('DB_SSL_REJECT_UNAUTHORIZED', false) // set true if you provide CA
        // ca: getEnvVar('DB_CA_CERT', null) // <-- paste CA cert string if you have it
      },
    }
  : {};

module.exports = {
  development: {
    ...(useDbUrl
      ? { use_env_variable: 'DATABASE_URL' }
      : {
          username: getEnvVar('DB_USERNAME', 'postgres'),
          password: getEnvVar('DB_PASSWORD', 'postgres'),
          database: getEnvVar('DB_DATABASE', 'reciprocity_db'),
          host: getEnvVar('DB_HOST', 'localhost'),
          port: getEnvVar('DB_PORT', 5432),
        }),
    ...base,
    // Important: provide a function or false
    logging: getEnvVar('SQL_LOG', true) ? console.log : false,
  },

  test: {
    ...(useDbUrl
      ? { use_env_variable: 'DATABASE_URL' }
      : {
          username: getEnvVar('DB_USERNAME', 'postgres'),
          password: getEnvVar('DB_PASSWORD', 'postgres'),
          database: getEnvVar('DB_DATABASE', 'reciprocity_db_test'),
          host: getEnvVar('DB_HOST', 'localhost'),
          port: getEnvVar('DB_PORT', 5432),
        }),
    ...base,
    logging: false, // keep CI clean
  },

  production: {
    ...(useDbUrl
      ? { use_env_variable: 'DATABASE_URL' }
      : {
          username: getEnvVar('DB_USERNAME', 'postgres'),
          password: getEnvVar('DB_PASSWORD', 'postgres'),
          database: getEnvVar('DB_DATABASE', 'reciprocity_db'),
          host: getEnvVar('DB_HOST', 'localhost'),
          port: getEnvVar('DB_PORT', 5432),
        }),
    ...base,
    logging: false, // or set to a custom function that routes to your logger
    dialectOptions: prodDialectOptions,
  },
};
