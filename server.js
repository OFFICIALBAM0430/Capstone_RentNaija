require("dotenv").config();

const app = require("./src/app");
const db = require("./src/config/database");

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    console.log(`RentNaija API running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
});

async function shutdown() {
    console.log("SHutting down RentNaija API...");

    server.close(async () => {
        try {
            await db.destroy();
            console.log("Database connection closed.");
            process.exit(0);
        } catch (error) {
            console.log("Error closing database:", error.message);
            process.exit(1);
        }
    });
}

process.on("SIGNIT", shutdown);
process.on("SIGTERM", shutdown);