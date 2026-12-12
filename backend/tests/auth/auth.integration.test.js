import dotenv from "dotenv";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { createApp } from "../../src/app.js";
import { authenticate } from "../../src/middleware/authenticate.js";
import { requireRoles } from "../../src/middleware/authorize.js";
import { createAuthToken } from "../../src/utils/jwt.js";
import User from "../../src/models/User.js";

dotenv.config({ path: path.resolve(process.cwd(), "../.env.test") });

const describeWithTestDatabase = process.env.MONGODB_TEST_URI ? describe : describe.skip;

describeWithTestDatabase("authentication API and middleware", () => {
  let app;
  let protectedApp;

  beforeAll(async () => {
    if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error("MONGODB_TEST_URI must point to a database separate from MONGODB_URI.");
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI, { serverSelectionTimeoutMS: 10000 });
    await User.init();
    app = createApp();
    protectedApp = express();
    protectedApp.get("/admin", authenticate, requireRoles("admin"), (req, res) => res.json({ id: req.user.id }));
  }, 30000);

  beforeEach(async () => User.deleteMany({}));

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });

  it("registers a regular user and never returns a password", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Riya Sen", email: "RIYA@example.com", password: "Craft@12345", role: "admin",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ name: "Riya Sen", email: "riya@example.com", role: "user" });
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.token).toEqual(expect.any(String));
    const stored = await User.findOne({ email: "riya@example.com" }).select("+password");
    expect(stored.password).not.toBe("Craft@12345");
  });

  it("returns clear validation and duplicate-email errors", async () => {
    const invalid = await request(app).post("/api/auth/register").send({ name: "Riya", email: "bad", password: "short" });
    expect(invalid.status).toBe(400);

    await User.create({ name: "Riya Sen", email: "riya@example.com", password: "Craft@12345" });
    const duplicate = await request(app).post("/api/auth/register").send({
      name: "Another User", email: "RIYA@example.com", password: "Craft@12345",
    });
    expect(duplicate.status).toBe(409);
  });

  it("logs in and uses one generic error for unknown email and wrong password", async () => {
    await User.create({ name: "Ari Rao", email: "ari@example.com", password: "Craft@12345" });
    const success = await request(app).post("/api/auth/login").send({ email: "ARI@example.com", password: "Craft@12345" });
    expect(success.status).toBe(200);
    expect(success.body.token).toEqual(expect.any(String));

    const wrongPassword = await request(app).post("/api/auth/login").send({ email: "ari@example.com", password: "wrong" });
    const unknownEmail = await request(app).post("/api/auth/login").send({ email: "unknown@example.com", password: "wrong" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it("allows admin login intent only for an account whose stored role is admin", async () => {
    await User.create([
      { name: "Admin Account", email: "admin@example.com", password: "Craft@12345", role: "admin" },
      { name: "Regular Account", email: "regular@example.com", password: "Craft@12345", role: "user" },
    ]);
    const admin = await request(app).post("/api/auth/login").send({ email: "admin@example.com", password: "Craft@12345", loginAs: "admin" });
    const userDenied = await request(app).post("/api/auth/login").send({ email: "regular@example.com", password: "Craft@12345", loginAs: "admin" });
    const regular = await request(app).post("/api/auth/login").send({ email: "regular@example.com", password: "Craft@12345", loginAs: "user", role: "admin" });
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe("admin");
    expect(userDenied.status).toBe(403);
    expect(regular.status).toBe(200);
    expect(regular.body.user.role).toBe("user");
  });

  it("rejects missing, invalid, and expired authentication tokens", async () => {
    const missing = await request(protectedApp).get("/admin");
    const invalid = await request(protectedApp).get("/admin").set("Authorization", "Bearer invalid");
    const expired = createAuthToken(new mongoose.Types.ObjectId().toString(), "-1s");
    const expiredResponse = await request(protectedApp).get("/admin").set("Authorization", `Bearer ${expired}`);
    expect([missing.status, invalid.status, expiredResponse.status]).toEqual([401, 401, 401]);
  });

  it("loads current role from the database before authorizing", async () => {
    const user = await User.create({ name: "Regular User", email: "user@example.com", password: "Craft@12345" });
    const userToken = createAuthToken(user.id);
    const denied = await request(protectedApp).get("/admin").set("Authorization", `Bearer ${userToken}`);
    expect(denied.status).toBe(403);

    user.role = "admin";
    await user.save();
    const adminToken = createAuthToken(user.id);
    const allowed = await request(protectedApp).get("/admin").set("Authorization", `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
  });
});

