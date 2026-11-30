const db = require("../src/config/database");

async function testDatabaseConnection() {
    try {
        const result = await db.raw(`
            SELECT
            current_database() AS database,
            current_user AS user
            `);

        console.log("Database connection successfully");
        console.log("Database:", result.rows[0].database);
        console.log("User:", result.rows[0].user);
    } catch (error) {
        console.error("database connection failed");
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await db.destroy();
    }
}

testDatabaseConnection();