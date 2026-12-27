import mongoose from "mongoose";

const benchmarkArticleSchema = new mongoose.Schema(
    {
        id: {
            type: Number,
            required: [true, "Benchmark article ID is required."],
            unique: true,
            min: [1, "Article ID must be positive."],
            validate: {
                validator: Number.isSafeInteger,
                message: "Article ID must be an integer.",
            },
        },

        title: {
            type: String,
            required: [true, "Article title is required."],
            trim: true,
            maxlength: [200, "Title cannot exceed 200 characters."],
        },

        content: {
            type: String,
            required: [true, "Article content is required."],
            maxlength: [20000, "Content cannot exceed 20000 characters."],
            validate: {
                validator: (value) => value.trim().length > 0,
                message: "Article content cannot contain only whitespace.",
            },
        },

        author: {
            type: String,
            required: [true, "Article author is required."],
            trim: true,
            maxlength: [100, "Author cannot exceed 100 characters."],
        },

        category: {
            type: String,
            required: [true, "Article category is required."],
            trim: true,
            maxlength: [100, "Category cannot exceed 100 characters."],
        },
    },
    {
        collection: "benchmark_articles",
        timestamps: true,
        versionKey: false,
        strict: "throw",
    },
);

const BenchmarkArticle = mongoose.model(
    "BenchmarkArticle",
    benchmarkArticleSchema,
);

export default BenchmarkArticle;
