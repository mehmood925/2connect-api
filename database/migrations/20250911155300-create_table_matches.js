'use strict';

const { DataTypes } = require('sequelize');


const MatchStatusEnum = {
  PENDING: 'pending',
  APPROVED: 'approved',
  DECLINED: 'declined',
};

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('matches', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      batch_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'match_batches',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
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
      user_a_persona_compatibility_score: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      user_b_persona_compatibility_score: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      user_a_decision: {
        type: DataTypes.ENUM(...Object.values(MatchStatusEnum)),
        allowNull: true,
      },
      user_b_decision: {
        type: DataTypes.ENUM(...Object.values(MatchStatusEnum)),
        allowNull: true,
      },
      user_a_designation: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      user_b_designation: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      user_a_objective: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      user_b_objective: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      ai_remarks_after_chat: {
        type: DataTypes.ENUM(...Object.values(MatchStatusEnum)),
        allowNull: true,
      },
      user_to_user_conversation: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      status: {
        type: DataTypes.ENUM(...Object.values(MatchStatusEnum)),
        defaultValue: MatchStatusEnum.PENDING,
      },
      perfect_match: {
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
    await queryInterface.dropTable('matches');
  },
};
