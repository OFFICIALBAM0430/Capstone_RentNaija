require("dotenv").config();

const sharedConfig = {
    client: "pg",
    migrations: {
        directory: "./src/database/migrations",
        extension: "js",
    },
    seeds: {
        directory: "./src/database/seeds",
        extension: "js",
    },
    pool: {
        min: 2,
        max: 10,
    },
};

const knexConfig = {
    development: {
        ...sharedConfig,
        connection: {
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
        },
    },
    production: {
        ...sharedConfig,
        connection: {
            connectionString: process.env.DATABASE_URL,
            ssl: { rejectUnauthorized: false },
        },
    },
};

module.exports = knexConfig;
