process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "rentnaija-test-secret-only";

jest.mock("../src/config/database", () => jest.fn());

const request = require("supertest");
const app = require("../src/app");

describe("application entry points", () => {
  test("root URL returns API information", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      name: "RentNaija API",
      endpoints: {
        health: "/api/health",
        api: "/api/v1",
      },
    });
  });

  test("health endpoint remains available", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("normalizes repeated slashes in API paths without changing query strings", async () => {
    const response = await request(app).get("/api/v1//properties//mine?include=images");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});
