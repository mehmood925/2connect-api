const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function runCmd(cmd, label) {
  console.log(`\n▶️  ${label}...`);
  try {
    execSync(cmd, { stdio: 'inherit' });
    console.log(`✅ ${label} completed successfully!`);
  } catch (error) {
    console.error(`❌ ${label} failed:`, error.stderr?.toString() || error.message);
    process.exit(1);
  }
}

console.log('🚀 Initializing database...');

// Ensure config exists
const configFile = path.join(__dirname, '..', 'database', 'config.js');
if (!fs.existsSync(configFile)) {
  runCmd('npx sequelize-cli init', 'Initialize Sequelize config');
}

// Pick env
const env = process.env.NODE_ENV || 'development';

// Run migrations
runCmd(`npx sequelize-cli db:migrate --env ${env}`, 'Run migrations');

// Run seeds (skip in prod unless explicitly allowed)
if (env !== 'production' || process.env.ALLOW_SEEDS === 'true') {
  runCmd(`npx sequelize-cli db:seed:all --env ${env}`, 'Run seeds');
}

console.log('\n🎉 Database setup completed!');
