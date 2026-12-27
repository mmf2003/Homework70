import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    parseBenchmarkQuery,
    benchmarkArray,
    benchmarkCursor,
    benchmarkAggregation,
    compareBenchmarkResults,
    verifyBenchmarkResults,
    runArticleBenchmark,
    runBenchmark,
} from "../src/services/articleBenchmarkService.js";

import { ApiError } from "../src/utils/ApiError.js";

// TEST DATA

const documents = [
    { _id: 1, content: "Hello" },
    { _id: 2, content: "MongoDB" },
    { _id: 3, content: "Node.js" },
];

// MOCK MONGOOSE MODEL

function createMockModel(data = documents, options = {}) {
    const state = {
        limit: null,
        batchSize: null,
        sort: null,
        filter: null,
        pipeline: null,
        leanCalled: false,
        arrayCalled: false,
        cursorClosed: false,
        aggregationClosed: false,
        aggregationOptions: {},
        aggregationBatchSize: null,
        countCalled: false,
    };

    const model = {
        db: {
            readyState: options.readyState ?? 1,
        },

        countDocuments(filter) {
            state.countCalled = true;
            state.filter = filter;

            return {
                async exec() {
                    if (options.countError) {
                        throw new Error("Count failed");
                    }

                    return data.length;
                },
            };
        },

        find(filter) {
            state.filter = filter;

            let selectedDocuments = [...data];

            return {
                sort(value) {
                    state.sort = value;
                    return this;
                },

                limit(value) {
                    state.limit = value;
                    selectedDocuments = selectedDocuments.slice(0, value);

                    return this;
                },

                batchSize(value) {
                    state.batchSize = value;
                    return this;
                },

                lean() {
                    state.leanCalled = true;
                    return this;
                },

                async exec() {
                    state.arrayCalled = true;
                    return selectedDocuments;
                },

                cursor() {
                    return {
                        async close() {
                            state.cursorClosed = true;
                        },

                        async *[Symbol.asyncIterator]() {
                            for (const document of selectedDocuments) {
                                yield document;

                                if (options.cursorError) {
                                    throw new Error("Cursor iteration failed");
                                }
                            }
                        },
                    };
                },
            };
        },

        aggregate(pipeline) {
            state.pipeline = pipeline;

            const limitStage = pipeline.find(
                (stage) => stage.$limit !== undefined,
            );

            const selectedDocuments = data.slice(
                0,
                limitStage?.$limit ?? data.length,
            );

            const totalContentLength = selectedDocuments.reduce(
                (total, document) =>
                    total + [...(document.content ?? "")].length,
                0,
            );

            return {
                allowDiskUse(value) {
                    state.aggregationOptions.allowDiskUse = value;
                    return this;
                },

                cursor(cursorOptions) {
                    state.aggregationBatchSize = cursorOptions.batchSize;

                    return {
                        async next() {
                            if (options.aggregationError) {
                                throw new Error("Aggregation failed");
                            }

                            if (!selectedDocuments.length) {
                                return null;
                            }

                            return {
                                documentsProcessed: selectedDocuments.length,

                                totalContentLength,

                                averageContentLength:
                                    totalContentLength /
                                    selectedDocuments.length,
                            };
                        },

                        async close() {
                            state.aggregationClosed = true;
                        },
                    };
                },
            };
        },
    };

    return { model, state };
}

// RESULT HELPERS

function createResult(overrides = {}) {
    return {
        documentsProcessed: 3,
        totalContentLength: 19,
        averageContentLength: 6.333,
        ...overrides,
    };
}

function assertPerformanceMetrics(result) {
    const fields = [
        "executionTimeMs",
        "heapBeforeMb",
        "heapAfterMb",
        "heapDeltaMb",
        "sampledPeakHeapMb",
        "sampledPeakHeapIncreaseMb",
        "rssBeforeMb",
        "rssAfterMb",
        "rssDeltaMb",
        "sampledPeakRssMb",
        "documentsPerSecond",
        "documentsProcessed",
        "totalContentLength",
        "averageContentLength",
    ];

    for (const field of fields) {
        assert.ok(
            Number.isFinite(result[field]),
            `${field} must be a finite number`,
        );
    }

    assert.ok(result.executionTimeMs >= 0);
    assert.ok(result.documentsPerSecond >= 0);
    assert.ok(result.sampledPeakHeapIncreaseMb >= 0);
}

function assertEmptyResult(result) {
    assert.equal(result.documentsProcessed, 0);
    assert.equal(result.totalContentLength, 0);
    assert.equal(result.averageContentLength, 0);
}

// QUERY VALIDATION

describe("Benchmark Query Validation", () => {
    const validQueries = [
        ["default options", {}, 1000, 1000],
        ["string parameters", { limit: "10000", batchSize: "500" }, 10000, 500],
        ["numeric parameters", { limit: 5000, batchSize: 100 }, 5000, 100],
        ["maximum values", { limit: 100000, batchSize: 1000 }, 100000, 1000],
        ["minimum values", { limit: 1, batchSize: 1 }, 1, 1],
        ["default batch size", { limit: 10000 }, 10000, 1000],
        ["default limit", { batchSize: 500 }, 1000, 500],
    ];

    for (const [name, query, limit, batchSize] of validQueries) {
        it(`Should support ${name}`, () => {
            assert.deepEqual(parseBenchmarkQuery(query), { limit, batchSize });
        });
    }

    const invalidLimits = [
        0,
        -1,
        100001,
        1.5,
        "abc",
        "",
        null,
        true,
        [],
        {},
        Infinity,
        NaN,
    ];

    for (const value of invalidLimits) {
        it(`Rejects invalid limit: ${String(value)}`, () => {
            assert.throws(
                () => parseBenchmarkQuery({ limit: value }),
                ApiError,
            );
        });
    }

    const invalidBatchSizes = [
        0,
        -1,
        1001,
        2.5,
        "invalid",
        "",
        null,
        false,
        [],
        {},
        Infinity,
        NaN,
    ];

    for (const value of invalidBatchSizes) {
        it(`Rejects invalid batch size: ${String(value)}`, () => {
            assert.throws(
                () => parseBenchmarkQuery({ batchSize: value }),
                ApiError,
            );
        });
    }
});

// ARRAY BENCHMARK

describe("Array Benchmark", () => {
    it("Processes all documents", async () => {
        const { model } = createMockModel();
        const result = await benchmarkArray(model, 3);

        assert.equal(result.method, "array");
        assert.equal(result.documentsProcessed, 3);
        assert.equal(result.totalContentLength, 19);
        assert.equal(result.averageContentLength, 6.333);
    });

    it("Uses Mongoose lean and exec", async () => {
        const { model, state } = createMockModel();

        await benchmarkArray(model, 3);

        assert.equal(state.leanCalled, true);
        assert.equal(state.arrayCalled, true);
    });

    it("Applies document limit", async () => {
        const { model, state } = createMockModel();
        const result = await benchmarkArray(model, 2);

        assert.equal(state.limit, 2);
        assert.equal(result.documentsProcessed, 2);
        assert.equal(result.totalContentLength, 12);
        assert.equal(result.averageContentLength, 6);
    });

    it("Sorts documents by ID", async () => {
        const { model, state } = createMockModel();

        await benchmarkArray(model, 3);

        assert.deepEqual(state.sort, { _id: 1 });
    });

    it("Handles empty collections", async () => {
        const { model } = createMockModel([]);

        assertEmptyResult(await benchmarkArray(model, 1000));
    });

    it("Returns performance metrics", async () => {
        const { model } = createMockModel();

        assertPerformanceMetrics(await benchmarkArray(model, 3));
    });

    it("Handles missing content", async () => {
        const { model } = createMockModel([
            { _id: 1 },
            { _id: 2, content: null },
        ]);

        const result = await benchmarkArray(model, 2);

        assert.equal(result.documentsProcessed, 2);
        assert.equal(result.totalContentLength, 0);
    });

    it("Counts Unicode code points", async () => {
        const { model } = createMockModel([{ _id: 1, content: "A😀B" }]);

        const result = await benchmarkArray(model, 1);

        assert.equal(result.totalContentLength, 3);
    });
});

// CURSOR BENCHMARK

describe("Cursor Benchmark", () => {
    it("Processes all documents", async () => {
        const { model } = createMockModel();
        const result = await benchmarkCursor(model, 3, 1000);

        assert.equal(result.method, "cursor");
        assert.equal(result.documentsProcessed, 3);
        assert.equal(result.totalContentLength, 19);
        assert.equal(result.averageContentLength, 6.333);
    });

    it("Applies batch size", async () => {
        const { model, state } = createMockModel();

        await benchmarkCursor(model, 3, 500);

        assert.equal(state.batchSize, 500);
    });

    it("Applies document limit", async () => {
        const { model, state } = createMockModel();
        const result = await benchmarkCursor(model, 2, 100);

        assert.equal(state.limit, 2);
        assert.equal(result.documentsProcessed, 2);
        assert.equal(result.totalContentLength, 12);
    });

    it("Uses lean cursor without loading a full array", async () => {
        const { model, state } = createMockModel();

        await benchmarkCursor(model, 3, 100);

        assert.equal(state.leanCalled, true);
        assert.equal(state.arrayCalled, false);
    });

    it("Closes cursor after processing", async () => {
        const { model, state } = createMockModel();

        await benchmarkCursor(model, 3, 100);

        assert.equal(state.cursorClosed, true);
    });

    it("Closes cursor when iteration fails", async () => {
        const { model, state } = createMockModel(documents, {
            cursorError: true,
        });

        await assert.rejects(
            () => benchmarkCursor(model, 10, 100),
            /Cursor iteration failed/,
        );

        assert.equal(state.cursorClosed, true);
    });

    it("Handles empty collections", async () => {
        const { model, state } = createMockModel([]);

        assertEmptyResult(await benchmarkCursor(model, 1000, 100));

        assert.equal(state.cursorClosed, true);
    });

    it("Returns performance metrics", async () => {
        const { model } = createMockModel();

        assertPerformanceMetrics(await benchmarkCursor(model, 3, 100));
    });

    it("Counts Unicode code points", async () => {
        const { model } = createMockModel([{ _id: 1, content: "A😀B" }]);

        const result = await benchmarkCursor(model, 1, 100);

        assert.equal(result.totalContentLength, 3);
    });
});

// AGGREGATION BENCHMARK

describe("Aggregation Benchmark", () => {
    it("Calculates document statistics", async () => {
        const { model } = createMockModel();
        const result = await benchmarkAggregation(model, 3);

        assert.equal(result.method, "aggregation");
        assert.equal(result.documentsProcessed, 3);
        assert.equal(result.totalContentLength, 19);
        assert.equal(result.averageContentLength, 6.333);
    });

    it("Uses aggregation pipeline", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        assert.ok(Array.isArray(state.pipeline));
        assert.ok(state.pipeline.length > 0);
    });

    it("Applies sorting", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        assert.deepEqual(state.pipeline[0], { $sort: { _id: 1 } });
    });

    it("Applies limit", async () => {
        const { model, state } = createMockModel();
        const result = await benchmarkAggregation(model, 2);

        assert.ok(state.pipeline.some((stage) => stage.$limit === 2));

        assert.equal(result.documentsProcessed, 2);
        assert.equal(result.totalContentLength, 12);
    });

    it("Uses $strLenCP operator", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        const projection = state.pipeline.find(
            (stage) => stage.$project?.contentLength,
        );

        assert.ok(projection.$project.contentLength.$strLenCP);
    });

    it("Uses $group operator", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        assert.ok(state.pipeline.some((stage) => stage.$group));
    });

    it("Uses $sum operator", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        const group = state.pipeline.find((stage) => stage.$group);

        assert.deepEqual(group.$group.documentsProcessed, { $sum: 1 });

        assert.deepEqual(group.$group.totalContentLength, {
            $sum: "$contentLength",
        });
    });

    it("Uses $avg operator", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        const group = state.pipeline.find((stage) => stage.$group);

        assert.deepEqual(group.$group.averageContentLength, {
            $avg: "$contentLength",
        });
    });

    it("Enables allowDiskUse", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        assert.equal(state.aggregationOptions.allowDiskUse, true);
    });

    it("Closes aggregation cursor", async () => {
        const { model, state } = createMockModel();

        await benchmarkAggregation(model, 3);

        assert.equal(state.aggregationClosed, true);
        assert.equal(state.aggregationBatchSize, 1);
    });

    it("Closes cursor when aggregation fails", async () => {
        const { model, state } = createMockModel(documents, {
            aggregationError: true,
        });

        await assert.rejects(
            () => benchmarkAggregation(model, 10),
            /Aggregation failed/,
        );

        assert.equal(state.aggregationClosed, true);
    });

    it("Handles empty aggregation results", async () => {
        const { model, state } = createMockModel([]);

        assertEmptyResult(await benchmarkAggregation(model, 1000));

        assert.equal(state.aggregationClosed, true);
    });

    it("Returns performance metrics", async () => {
        const { model } = createMockModel();

        assertPerformanceMetrics(await benchmarkAggregation(model, 3));
    });
});

// RESULT COMPARISON

describe("Benchmark Results Comparison", () => {
    it("Returns true for identical results", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult(),
                createResult(),
            ]),
            true,
        );
    });

    const differences = [
        ["document counts", { documentsProcessed: 2 }],
        ["total lengths", { totalContentLength: 100 }],
        ["average lengths", { averageContentLength: 10 }],
    ];

    for (const [name, overrides] of differences) {
        it(`Detects different ${name}`, () => {
            assert.equal(
                compareBenchmarkResults([
                    createResult(),
                    createResult(overrides),
                    createResult(),
                ]),
                false,
            );
        });
    }

    it("Supports small rounding differences", () => {
        assert.equal(
            compareBenchmarkResults([
                createResult(),
                createResult({
                    averageContentLength: 6.3331,
                }),
                createResult(),
            ]),
            true,
        );
    });

    const invalidResults = [
        ["empty results", []],
        ["incomplete results", [createResult(), createResult()]],
        ["undefined results", undefined],
        ["null results", null],
        ["non-array results", {}],
    ];

    for (const [name, value] of invalidResults) {
        it(`Rejects ${name}`, () => {
            assert.equal(compareBenchmarkResults(value), false);
        });
    }

    it("Supports legacy verifyBenchmarkResults export", () => {
        assert.equal(verifyBenchmarkResults, compareBenchmarkResults);

        assert.equal(
            verifyBenchmarkResults([
                createResult(),
                createResult(),
                createResult(),
            ]),
            true,
        );
    });
});

// INTEGRATION BETWEEN METHODS

describe("Benchmark Methods Integration", () => {
    const cases = [
        ["normal data", documents, 3],
        ["empty data", [], 1000],
        [
            "Unicode data",
            [
                { _id: 1, content: "Hello 😀" },
                { _id: 2, content: "MongoDB 🚀" },
                { _id: 3, content: "Node.js" },
            ],
            3,
        ],
        [
            "large datasets",
            Array.from({ length: 10000 }, (_, index) => ({
                _id: index + 1,
                content: "MongoDB Benchmark",
            })),
            10000,
        ],
    ];

    for (const [name, data, limit] of cases) {
        it(`Returns matching results for ${name}`, async () => {
            const { model } = createMockModel(data);

            const array = await benchmarkArray(model, limit);

            const cursor = await benchmarkCursor(model, limit, 1000);

            const aggregation = await benchmarkAggregation(model, limit);

            for (const result of [array, cursor, aggregation]) {
                assert.equal(
                    result.documentsProcessed,
                    Math.min(data.length, limit),
                );
            }

            assert.equal(
                verifyBenchmarkResults([array, cursor, aggregation]),
                true,
            );
        });
    }
});

// MAIN SERVICE VALIDATION

describe("Main Benchmark Service", () => {
    it("Exports runArticleBenchmark", () => {
        assert.equal(typeof runArticleBenchmark, "function");
    });

    it("Supports legacy runBenchmark export", () => {
        assert.equal(runBenchmark, runArticleBenchmark);
    });

    it("Rejects invalid limit before database access", async () => {
        await assert.rejects(() => runArticleBenchmark({ limit: 0 }), ApiError);
    });

    it("Rejects invalid batch size before database access", async () => {
        await assert.rejects(
            () => runArticleBenchmark({ batchSize: 1001 }),
            ApiError,
        );
    });

    it("Rejects a disconnected database", async () => {
        const { model, state } = createMockModel(documents, { readyState: 0 });

        await assert.rejects(
            () => runArticleBenchmark({}, model),
            (error) => error.statusCode === 503,
        );

        assert.equal(state.countCalled, false);
    });

    it("Rejects an empty benchmark collection", async () => {
        const { model } = createMockModel([]);

        await assert.rejects(
            () => runArticleBenchmark({}, model),
            (error) => error.statusCode === 400,
        );
    });

    it("Runs all methods using the available document count", async () => {
        const { model, state } = createMockModel();

        const result = await runArticleBenchmark(
            {
                limit: 1000,
                batchSize: 100,
            },
            model,
        );

        assert.equal(state.countCalled, true);
        assert.equal(result.collection, "benchmark_articles");
        assert.equal(result.requestedDocuments, 1000);
        assert.equal(result.availableDocuments, 3);
        assert.equal(result.batchSize, 100);
        assert.equal(result.resultsMatch, true);

        assert.deepEqual(
            result.results.map((item) => item.method),
            ["array", "cursor", "aggregation"],
        );

        assert.ok(
            result.results.every((item) => item.documentsProcessed === 3),
        );
    });

    it("Releases benchmark lock after database errors", async () => {
        const failed = createMockModel(documents, { countError: true });

        await assert.rejects(
            () => runArticleBenchmark({}, failed.model),
            /Count failed/,
        );

        const { model } = createMockModel();

        const result = await runArticleBenchmark({}, model);

        assert.equal(result.resultsMatch, true);
    });

    it("Prevents concurrent benchmark execution", async () => {
        const { model } = createMockModel();

        let release;

        const pendingCount = new Promise((resolve) => {
            release = resolve;
        });

        model.countDocuments = () => ({
            exec: () => pendingCount,
        });

        const firstRun = runArticleBenchmark({}, model);

        try {
            await assert.rejects(
                () => runArticleBenchmark({}, model),
                (error) => error.statusCode === 409,
            );
        } finally {
            release(documents.length);
            await firstRun;
        }
    });
});
