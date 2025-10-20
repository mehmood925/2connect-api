'use strict';
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

module.exports = {
    up: async (queryInterface, Sequelize) => {
        const password = await bcrypt.hash('SuperAdmin@123', 12);

        // Check if super-admin role exists
        let [role] = await queryInterface.sequelize.query(
            "SELECT id FROM roles WHERE title = 'super-admin' LIMIT 1;",
            { type: Sequelize.QueryTypes.SELECT }
        );

        // If super-admin role doesn't exist, create it
        if (!role) {
            await queryInterface.sequelize.query(
                "INSERT INTO roles (id, title, created_at, updated_at) VALUES (?, ?, ?, ?);",
                {
                    replacements: [uuidv4(), 'super-admin', new Date(), new Date()],
                    type: Sequelize.QueryTypes.INSERT,
                }
            );

            // Fetch the newly created role
            [role] = await queryInterface.sequelize.query(
                "SELECT id FROM roles WHERE title = 'super-admin' LIMIT 1;",
                { type: Sequelize.QueryTypes.SELECT }
            );
        }

        // Insert super-admin user
        await queryInterface.bulkInsert('users', [
            {
                id: uuidv4(),
                role_id: role.id,
                provider: 'password',
                first_name: 'Super',
                last_name: 'Admin',
                email: 'superadmin@2connect.ai',
                password,
                is_email_verified: true,
                is_active: true,
                allow_matching: false,
                onboarding_status: 'completed',
                created_at: new Date(),
                updated_at: new Date(),
            },
        ]);
    },
    down: async (queryInterface) => {
        await queryInterface.bulkDelete('users', { email: 'superadmin@2connect.ai' });
    },
};
