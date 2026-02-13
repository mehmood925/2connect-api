'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeColumn('user_onboarding_answers', 'section_id');
    await queryInterface.removeColumn('user_onboarding_answers', 'answer');
    await queryInterface.removeColumn('user_onboarding_answers', 'question_id');
    await queryInterface.removeColumn('user_onboarding_answers', 'display_order');
    await queryInterface.removeColumn('user_onboarding_answers', 'user_input_response');
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn('user_onboarding_answers', 'user_input_response', {
      type: Sequelize.TEXT,
      allowNull: true, // default is NULL
      defaultValue: null,
    });
    await queryInterface.addColumn('user_onboarding_answers', 'display_order', {
      type: Sequelize.DOUBLE, // allows fractions like 1.1, 1.5, 2.25
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('user_onboarding_answers', 'question_id', {
      type: Sequelize.STRING,
      allowNull: true, // default is NULL
      defaultValue: null,
    });
    await queryInterface.addColumn('user_onboarding_answers', 'answer', {
      type: Sequelize.JSONB,
      allowNull: true, // default is NULL
      defaultValue: null,
    });
    await queryInterface.addColumn('user_onboarding_answers', 'section_id', {
      type: Sequelize.STRING,
      allowNull: true, // default is NULL
      defaultValue: null,
    });
  },
};
