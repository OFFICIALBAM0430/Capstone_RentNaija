require("dotenv").config();

const knexConfig = {
    development: {
        client: "pg",

        connection: {
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
        },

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
    },
};

module.exports = knexConfig;