import { describe, expect, it } from "@jest/globals";
import request from "supertest";
import { createApp } from "../src/app.js";

describe("health endpoint", () => {
  it("reports the API as healthy and reports a disconnected database", async () => {
    const response = await request(createApp()).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", database: "disconnected" });
  });
});
