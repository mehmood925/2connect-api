const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Initializing database...');

const configPath = path.join(__dirname, '..', 'database', 'config.js');
if (!fs.existsSync(configPath)) {
  console.log('Creating database configuration...');
  execSync('npx sequelize-cli init', { stdio: 'inherit' });
}

console.log('Running migrations...');
try {
  execSync('npx sequelize-cli db:migrate', { stdio: 'inherit' });
  console.log('Migrations completed successfully!');
} catch (error) {
  console.error('Migration failed:', error.message);
  process.exit(1);
}

console.log(' Running seeds...');
try {
  execSync('npx sequelize-cli db:seed:all', { stdio: 'inherit' });
  console.log('Seeds completed successfully!');
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exit(1);
}

console.log('Database setup completed!');
