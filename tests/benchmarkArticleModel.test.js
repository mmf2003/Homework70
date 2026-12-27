import { describe, it } from "node:test";
import assert from "node:assert/strict";

import BenchmarkArticle from "../src/models/BenchmarkArticle.js";

const validArticle = {
    id: 1,
    title: "Benchmark Article",
    content: "MongoDB performance benchmark content.",
    author: "Alex Johnson",
    category: "Backend",
};

describe("Benchmark Article Model", () => {
    it("Creates a valid benchmark article", async () => {
        const article = new BenchmarkArticle(validArticle);

        await article.validate();

        assert.equal(article.id, validArticle.id);
        assert.equal(article.title, validArticle.title);
        assert.equal(article.content, validArticle.content);
        assert.equal(article.author, validArticle.author);
        assert.equal(article.category, validArticle.category);
    });

    it("Uses the correct model and collection names", () => {
        assert.equal(BenchmarkArticle.modelName, "BenchmarkArticle");

        assert.equal(BenchmarkArticle.collection.name, "benchmark_articles");
    });

    it("Uses the correct schema options", () => {
        const options = BenchmarkArticle.schema.options;

        assert.equal(options.timestamps, true);
        assert.equal(options.versionKey, false);
        assert.equal(options.strict, "throw");
    });

    it("Automatically generates a MongoDB ObjectId", () => {
        const article = new BenchmarkArticle(validArticle);

        assert.ok(article._id);
    });

    it("Defines a unique index for article ID", () => {
        const indexes = BenchmarkArticle.schema.indexes();

        assert.ok(
            indexes.some(
                ([fields, options]) =>
                    fields.id === 1 && options.unique === true,
            ),
        );
    });
});

describe("Benchmark Article Required Fields", () => {
    const requiredFields = ["id", "title", "content", "author", "category"];

    for (const field of requiredFields) {
        it(`Rejects an article without ${field}`, async () => {
            const data = { ...validArticle };

            delete data[field];

            const article = new BenchmarkArticle(data);

            await assert.rejects(article.validate(), (error) => {
                assert.equal(error.name, "ValidationError");

                assert.ok(error.errors[field]);

                return true;
            });
        });
    }
});

describe("Benchmark Article ID Validation", () => {
    const invalidIds = [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "invalid"];

    for (const id of invalidIds) {
        it(`Rejects invalid ID: ${id}`, async () => {
            const article = new BenchmarkArticle({
                ...validArticle,
                id,
            });

            await assert.rejects(article.validate());
        });
    }
});

describe("Benchmark Article String Normalization", () => {
    const fields = ["title", "author", "category"];

    for (const field of fields) {
        it(`Trims whitespace from ${field}`, async () => {
            const article = new BenchmarkArticle({
                ...validArticle,
                [field]: `  ${validArticle[field]}  `,
            });

            await article.validate();

            assert.equal(article[field], validArticle[field]);
        });

        it(`Rejects whitespace-only ${field}`, async () => {
            const article = new BenchmarkArticle({
                ...validArticle,
                [field]: "   ",
            });

            await assert.rejects(article.validate());
        });
    }
});

describe("Benchmark Article Length Validation", () => {
    const limits = [
        {
            field: "title",
            max: 200,
        },
        {
            field: "content",
            max: 20000,
        },
        {
            field: "author",
            max: 100,
        },
        {
            field: "category",
            max: 100,
        },
    ];

    for (const { field, max } of limits) {
        it(`Rejects ${field} above maximum length`, async () => {
            const article = new BenchmarkArticle({
                ...validArticle,
                [field]: "A".repeat(max + 1),
            });

            await assert.rejects(article.validate());
        });
    }
});

describe("Benchmark Article Content Validation", () => {
    it("Rejects whitespace-only content", async () => {
        const article = new BenchmarkArticle({
            ...validArticle,
            content: "   ",
        });

        await assert.rejects(article.validate());
    });

    it("Preserves original content whitespace", async () => {
        const content = "  Benchmark content  ";

        const article = new BenchmarkArticle({
            ...validArticle,
            content,
        });

        await article.validate();

        assert.equal(article.content, content);
    });
});

describe("Benchmark Article Strict Schema", () => {
    it("Rejects unknown fields", () => {
        assert.throws(
            () =>
                new BenchmarkArticle({
                    ...validArticle,
                    unknownField: "invalid",
                }),
            {
                name: "StrictModeError",
            },
        );
    });
});
