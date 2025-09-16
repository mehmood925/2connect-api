const { Sequelize } = require('sequelize');
require('dotenv').config();

async function testConnection() {
  try {
    const sequelize = new Sequelize({
      dialect: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_DATABASE || 'reciprocity_db',
      logging: console.log,
    });

    await sequelize.authenticate();
    console.log('Database connection successful!');
    
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
}

testConnection();