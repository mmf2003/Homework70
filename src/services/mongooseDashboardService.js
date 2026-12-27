import mongoose from "mongoose";

import Article from "../models/Article.js";
import BenchmarkArticle from "../models/BenchmarkArticle.js";

const SAMPLE_LIMIT = 5;

function getOptionValue(value) {
    return Array.isArray(value) ? value[0] : value;
}

function getSchemaFields(schema) {
    const fields = [];

    schema.eachPath((name, schemaType) => {
        const options = schemaType.options ?? {};

        const required =
            getOptionValue(options.required) === true ||
            schemaType.isRequired === true;

        const rules = [];

        if (options.unique === true) {
            rules.push("Unique index");
        }

        if (options.trim === true) {
            rules.push("Trim whitespace");
        }

        const limits = [
            ["min", "Minimum"],
            ["max", "Maximum"],
            ["minlength", "Minimum length"],
            ["maxlength", "Maximum length"],
        ];

        for (const [key, label] of limits) {
            const value = getOptionValue(options[key]);

            if (value !== undefined && value !== null) {
                rules.push(`${label}: ${value}`);
            }
        }

        if (options.validate) {
            rules.push("Custom validator");
        }

        if (
            name === "_id" ||
            (schema.options.timestamps &&
                ["createdAt", "updatedAt"].includes(name))
        ) {
            rules.push("Automatically generated");
        }

        fields.push({
            name,
            type: schemaType.instance,
            required,
            rules,
        });
    });

    return fields;
}

function getSchemaIndexes(schema) {
    const indexes = schema.indexes().map(([fields, options]) => ({
        fields,
        unique: options.unique === true,
        automatic: false,
    }));

    // MongoDB creates the default _id index automatically.
    return [
        {
            fields: { _id: 1 },
            unique: true,
            automatic: true,
        },

        ...indexes,
    ];
}

async function getModelDetails(model) {
    const [count, samples] = await Promise.all([
        model.countDocuments({}).exec(),

        model
            .find({})
            .select("id title author category -_id")
            .sort({ id: 1 })
            .limit(SAMPLE_LIMIT)
            .lean()
            .exec(),
    ]);

    return {
        name: model.modelName,

        collection: model.collection.name,

        count,

        fields: getSchemaFields(model.schema),

        indexes: getSchemaIndexes(model.schema),

        options: {
            timestamps: Boolean(model.schema.options.timestamps),

            strict: model.schema.options.strict,

            versionKey: model.schema.options.versionKey,
        },

        samples,
    };
}

export async function getMongooseDashboard() {
    const models = await Promise.all([
        getModelDetails(Article),

        getModelDetails(BenchmarkArticle),
    ]);

    const totalDocuments = models.reduce(
        (total, model) => total + model.count,
        0,
    );

    return {
        odm: "Mongoose",

        version: mongoose.version,

        totalModels: models.length,

        totalDocuments,

        models,
    };
}
