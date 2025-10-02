'use strict';

const { DataTypes } = require('sequelize');
const conversationStatusEnum = {
  OPEN: 'open',
  DELETED: 'deleted',
};
module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('ai_conversations', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_a_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      user_b_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      user_a_feedback: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      user_b_feedback: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      match_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'matches',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      status: {
        type: DataTypes.ENUM(...Object.values(conversationStatusEnum)),
        allowNull: false,
        defaultValue: conversationStatusEnum.OPEN,
      },
      at_chat_summary: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      at_chat_metrics: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      user_to_user_conversation: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      created_at: {
        allowNull: false,
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        allowNull: false,
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ai_conversations');
  },
};
