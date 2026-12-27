import { performance } from "node:perf_hooks";

import BenchmarkArticle from "../models/BenchmarkArticle.js";
import { ApiError } from "../utils/ApiError.js";

const COLLECTION_NAME = "benchmark_articles";

const DEFAULT_LIMIT = 1000;
const MAX_LIMIT = 100000;

const DEFAULT_BATCH_SIZE = 1000;
const MAX_BATCH_SIZE = 1000;

const MB = 1024 * 1024;

let benchmarkRunning = false;

// QUERY VALIDATION

function parseInteger(value, defaultValue, min, max) {
    if (value === undefined) {
        return defaultValue;
    }

    if (
        !["string", "number"].includes(typeof value) ||
        !/^\d+$/.test(String(value))
    ) {
        throw ApiError.badRequest("Value must be a positive integer.");
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number) || number < min || number > max) {
        throw ApiError.badRequest(`Value must be between ${min} and ${max}.`);
    }

    return number;
}

export function parseBenchmarkQuery(query = {}) {
    return {
        limit: parseInteger(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT),

        batchSize: parseInteger(
            query.batchSize,
            DEFAULT_BATCH_SIZE,
            1,
            MAX_BATCH_SIZE,
        ),
    };
}

// HELPERS

function round(value, digits = 3) {
    return Number(value.toFixed(digits));
}

function bytesToMb(bytes) {
    return round(bytes / MB);
}

function getMemoryUsage() {
    const memory = process.memoryUsage();

    return {
        heap: memory.heapUsed,
        rss: memory.rss,
    };
}

function collectGarbage() {
    if (typeof global.gc === "function") {
        global.gc();
    }
}

function getContentLength(content) {
    let length = 0;

    for (const character of content ?? "") {
        length++;
    }

    return length;
}

function createStatistics(documentsProcessed, totalContentLength) {
    return {
        documentsProcessed,
        totalContentLength,

        averageContentLength:
            documentsProcessed > 0
                ? round(totalContentLength / documentsProcessed)
                : 0,
    };
}

// PERFORMANCE MEASUREMENT

async function measurePerformance(method, operation) {
    collectGarbage();

    const memoryBefore = getMemoryUsage();

    let peakHeap = memoryBefore.heap;
    let peakRss = memoryBefore.rss;

    function sampleMemory() {
        const memory = getMemoryUsage();

        peakHeap = Math.max(peakHeap, memory.heap);
        peakRss = Math.max(peakRss, memory.rss);
    }

    const startedAt = performance.now();

    const sampler = setInterval(sampleMemory, 10);

    sampler.unref();

    try {
        const statistics = await operation(sampleMemory);

        const executionTimeMs = performance.now() - startedAt;

        sampleMemory();

        const memoryAfter = getMemoryUsage();

        return {
            method,

            executionTimeMs: round(executionTimeMs),

            heapBeforeMb: bytesToMb(memoryBefore.heap),

            heapAfterMb: bytesToMb(memoryAfter.heap),

            heapDeltaMb: bytesToMb(memoryAfter.heap - memoryBefore.heap),

            sampledPeakHeapMb: bytesToMb(peakHeap),

            sampledPeakHeapIncreaseMb: bytesToMb(peakHeap - memoryBefore.heap),

            rssBeforeMb: bytesToMb(memoryBefore.rss),

            rssAfterMb: bytesToMb(memoryAfter.rss),

            rssDeltaMb: bytesToMb(memoryAfter.rss - memoryBefore.rss),

            sampledPeakRssMb: bytesToMb(peakRss),

            documentsPerSecond:
                executionTimeMs > 0
                    ? round(
                          statistics.documentsProcessed /
                              (executionTimeMs / 1000),
                      )
                    : 0,

            ...statistics,
        };
    } finally {
        clearInterval(sampler);
    }
}

// ARRAY BENCHMARK

export async function benchmarkArray(model, limit) {
    return measurePerformance("array", async (sampleMemory) => {
        const documents = await model
            .find({})
            .sort({ _id: 1 })
            .limit(limit)
            .lean()
            .exec();

        sampleMemory();

        let documentsProcessed = 0;
        let totalContentLength = 0;

        for (const document of documents) {
            documentsProcessed++;

            totalContentLength += getContentLength(document.content);

            if (documentsProcessed % 100 === 0) {
                sampleMemory();
            }
        }

        sampleMemory();

        return createStatistics(documentsProcessed, totalContentLength);
    });
}

// CURSOR BENCHMARK

export async function benchmarkCursor(model, limit, batchSize) {
    return measurePerformance("cursor", async (sampleMemory) => {
        const cursor = model
            .find({})
            .sort({ _id: 1 })
            .limit(limit)
            .batchSize(batchSize)
            .lean()
            .cursor();

        let documentsProcessed = 0;
        let totalContentLength = 0;

        try {
            for await (const document of cursor) {
                documentsProcessed++;

                totalContentLength += getContentLength(document.content);

                if (documentsProcessed % 100 === 0) {
                    sampleMemory();
                }
            }

            sampleMemory();

            return createStatistics(documentsProcessed, totalContentLength);
        } finally {
            await cursor.close();
        }
    });
}

// AGGREGATION BENCHMARK

export async function benchmarkAggregation(model, limit) {
    return measurePerformance("aggregation", async (sampleMemory) => {
        const pipeline = [
            {
                $sort: {
                    _id: 1,
                },
            },

            {
                $limit: limit,
            },

            {
                $project: {
                    _id: 0,

                    contentLength: {
                        $strLenCP: {
                            $ifNull: ["$content", ""],
                        },
                    },
                },
            },

            {
                $group: {
                    _id: null,

                    documentsProcessed: {
                        $sum: 1,
                    },

                    totalContentLength: {
                        $sum: "$contentLength",
                    },

                    averageContentLength: {
                        $avg: "$contentLength",
                    },
                },
            },

            {
                $project: {
                    _id: 0,
                    documentsProcessed: 1,
                    totalContentLength: 1,
                    averageContentLength: 1,
                },
            },
        ];

        const cursor = model
            .aggregate(pipeline)
            .allowDiskUse(true)
            .cursor({ batchSize: 1 });

        try {
            const result = await cursor.next();

            sampleMemory();

            return {
                documentsProcessed: result?.documentsProcessed ?? 0,

                totalContentLength: result?.totalContentLength ?? 0,

                averageContentLength: round(result?.averageContentLength ?? 0),
            };
        } finally {
            await cursor.close();
        }
    });
}

// RESULTS COMPARISON

export function compareBenchmarkResults(results) {
    if (!Array.isArray(results) || results.length !== 3) {
        return false;
    }

    const baseline = results[0];

    return results.every((result) => {
        return (
            result.documentsProcessed === baseline.documentsProcessed &&
            result.totalContentLength === baseline.totalContentLength &&
            Math.abs(
                result.averageContentLength - baseline.averageContentLength,
            ) < 0.001
        );
    });
}

// MAIN BENCHMARK SERVICE

export async function runArticleBenchmark(
    query = {},
    model = BenchmarkArticle,
) {
    const { limit, batchSize } = parseBenchmarkQuery(query);

    if (benchmarkRunning) {
        throw new ApiError(409, "A benchmark is already running.");
    }

    benchmarkRunning = true;

    try {
        if (model.db.readyState !== 1) {
            throw new ApiError(503, "MongoDB connection is not available.");
        }

        const availableDocuments = await model.countDocuments({}).exec();

        if (availableDocuments === 0) {
            throw ApiError.badRequest(
                "Benchmark collection is empty. " +
                    "Run npm run seed:benchmark first.",
            );
        }

        const effectiveLimit = Math.min(limit, availableDocuments);

        const arrayResult = await benchmarkArray(model, effectiveLimit);

        const cursorResult = await benchmarkCursor(
            model,
            effectiveLimit,
            batchSize,
        );

        const aggregationResult = await benchmarkAggregation(
            model,
            effectiveLimit,
        );

        const results = [arrayResult, cursorResult, aggregationResult];

        return {
            collection: COLLECTION_NAME,

            requestedDocuments: limit,

            availableDocuments,

            batchSize,

            garbageCollectionEnabled: typeof global.gc === "function",

            resultsMatch: compareBenchmarkResults(results),

            results,
        };
    } finally {
        benchmarkRunning = false;
    }
}

// BACKWARD COMPATIBILITY

export const runBenchmark = runArticleBenchmark;

export const verifyBenchmarkResults = compareBenchmarkResults;
