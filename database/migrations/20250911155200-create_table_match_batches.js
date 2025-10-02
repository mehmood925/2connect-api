'use strict';

const { DataTypes } = require('sequelize');
const MatchBatchStatusEnum = {
  DRAFT: 'draft',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
};

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('match_batches', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      data: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(MatchBatchStatusEnum)),
        allowNull: false,
        defaultValue: MatchBatchStatusEnum.DRAFT,
      },
      match_date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      created_at: {
        allowNull: false,
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('match_batches');
  },
};
