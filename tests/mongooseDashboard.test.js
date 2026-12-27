import { describe, it, afterEach, mock } from "node:test";

import assert from "node:assert/strict";
import path from "node:path";

import express from "express";
import request from "supertest";
import mongoose from "mongoose";

import Article from "../src/models/Article.js";
import BenchmarkArticle from "../src/models/BenchmarkArticle.js";

import { getMongooseDashboard } from "../src/services/mongooseDashboardService.js";

import databaseRoutes from "../src/routes/databaseRoutes.js";

import { setTheme } from "../src/controllers/themeController.js";

const article = {
    id: 1,
    title: "Getting Started with Node.js",
    author: "Alex Johnson",
    category: "Backend",
};

const benchmarkArticle = {
    id: 1,
    title: "Benchmark Article 1",
    author: "Author 1",
    category: "Database",
};

afterEach(() => {
    mock.restoreAll();
});

function mockModel(model, count, samples, options = {}) {
    const state = {
        countExecuted: false,
        findExecuted: false,
        projection: null,
        sort: null,
        limit: null,
        lean: false,
    };

    mock.method(model, "countDocuments", () => ({
        async exec() {
            state.countExecuted = true;

            if (options.fail) {
                throw new Error("Database unavailable");
            }

            return count;
        },
    }));

    mock.method(model, "find", () => ({
        select(projection) {
            state.projection = projection;
            return this;
        },

        sort(value) {
            state.sort = value;
            return this;
        },

        limit(value) {
            state.limit = value;
            return this;
        },

        lean() {
            state.lean = true;
            return this;
        },

        async exec() {
            state.findExecuted = true;
            return samples;
        },
    }));

    return state;
}

function setupModels() {
    return [
        mockModel(Article, 3, [article]),

        mockModel(BenchmarkArticle, 10000, [benchmarkArticle]),
    ];
}

function createApp(theme = "light") {
    const app = express();

    app.set("views", path.resolve("views"));

    app.use(express.urlencoded({ extended: true }));

    app.use((req, res, next) => {
        res.locals.theme = theme;

        res.locals.currentPath = req.originalUrl;

        res.locals.currentUrl = req.originalUrl;

        res.locals.currentUser = null;

        next();
    });

    app.post("/theme", setTheme);

    app.use("/database", databaseRoutes);

    return app;
}

describe("Mongoose Dashboard", () => {
    it("Returns Mongoose version and both models", async () => {
        setupModels();

        const result = await getMongooseDashboard();

        assert.equal(result.odm, "Mongoose");
        assert.equal(result.version, mongoose.version);
        assert.equal(result.totalModels, 2);

        assert.deepEqual(
            result.models.map((model) => model.name),
            ["Article", "BenchmarkArticle"],
        );
    });

    it("Returns document counts and samples", async () => {
        setupModels();

        const result = await getMongooseDashboard();

        assert.equal(result.totalDocuments, 10003);
        assert.equal(result.models[0].count, 3);
        assert.equal(result.models[1].count, 10000);

        assert.deepEqual(result.models[0].samples, [article]);

        assert.deepEqual(result.models[1].samples, [benchmarkArticle]);
    });

    it("Uses bounded lean queries through both models", async () => {
        const states = setupModels();

        await getMongooseDashboard();

        for (const state of states) {
            assert.equal(state.countExecuted, true);
            assert.equal(state.findExecuted, true);
            assert.equal(state.lean, true);
            assert.equal(state.limit, 5);

            assert.deepEqual(state.sort, { id: 1 });

            assert.match(state.projection, /title/);
        }
    });

    it("Returns real schema fields and validation rules", async () => {
        setupModels();

        const result = await getMongooseDashboard();

        const articleFields = result.models[0].fields;

        const title = articleFields.find((field) => field.name === "title");

        assert.equal(title.type, "String");
        assert.equal(title.required, true);

        assert.ok(title.rules.includes("Maximum length: 200"));

        const benchmarkId = result.models[1].fields.find(
            (field) => field.name === "id",
        );

        assert.equal(benchmarkId.type, "Number");

        assert.ok(benchmarkId.rules.includes("Custom validator"));
    });

    it("Returns schema indexes", async () => {
        setupModels();

        const result = await getMongooseDashboard();

        const indexes = result.models[0].indexes;

        assert.ok(
            indexes.some((index) => index.fields._id === 1 && index.automatic),
        );

        assert.ok(
            indexes.some((index) => index.fields.id === 1 && index.unique),
        );

        assert.ok(indexes.some((index) => index.fields.title === "text"));
    });

    it("Returns schema options", async () => {
        setupModels();

        const result = await getMongooseDashboard();

        for (const model of result.models) {
            assert.equal(model.options.timestamps, true);
            assert.equal(model.options.strict, "throw");
            assert.equal(model.options.versionKey, false);
        }
    });

    it("Handles empty collections", async () => {
        mockModel(Article, 0, []);
        mockModel(BenchmarkArticle, 0, []);

        const result = await getMongooseDashboard();

        assert.equal(result.totalDocuments, 0);

        assert.ok(result.models.every((model) => model.samples.length === 0));
    });

    it("Returns dashboard through JSON API", async () => {
        setupModels();

        const response = await request(createApp())
            .get("/database/api/mongoose")
            .expect(200);

        assert.equal(response.body.success, true);

        assert.equal(response.body.data.totalDocuments, 10003);
    });

    it("Renders HTML dashboard with dark theme", async () => {
        setupModels();

        const response = await request(createApp("dark"))
            .get("/database/mongoose")
            .expect(200);

        assert.match(response.text, /Mongoose Dashboard/);
        assert.match(response.text, /data-theme="dark"/);
        assert.match(response.text, /10,000/);
        assert.match(response.text, /\/database\/api\/mongoose/);
        assert.match(response.text, /\/css\/mongooseDashboard.css/);
    });

    it("Escapes unsafe document titles", async () => {
        mockModel(Article, 1, [
            {
                ...article,
                title: "<script>alert(1)</script>",
            },
        ]);

        mockModel(BenchmarkArticle, 0, []);

        const response = await request(createApp())
            .get("/database/mongoose")
            .expect(200);

        assert.doesNotMatch(response.text, /<script>alert\(1\)<\/script>/);

        assert.match(response.text, /&lt;script&gt;/);
    });

    it("Handles database errors in JSON API", async () => {
        mockModel(Article, 0, [], { fail: true });
        mockModel(BenchmarkArticle, 0, []);

        const response = await request(createApp())
            .get("/database/api/mongoose")
            .expect(500);

        assert.equal(response.body.success, false);
    });

    it("Handles database errors on HTML dashboard", async () => {
        mockModel(Article, 0, [], { fail: true });
        mockModel(BenchmarkArticle, 0, []);

        const response = await request(createApp())
            .get("/database/mongoose")
            .expect(500);

        assert.match(response.text, /Failed to load Mongoose dashboard/);
    });

    it("Preserves dashboard URL when changing theme", async () => {
        const response = await request(createApp())
            .post("/theme")
            .type("form")
            .send({
                theme: "dark",
                redirectTo: "/database/mongoose",
            })
            .expect(303);

        assert.equal(response.headers.location, "/database/mongoose");
    });
});
