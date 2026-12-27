# Mongoose Data Models

## Overview

The application uses Mongoose ODM to define MongoDB
schemas, validate documents, configure indexes, and
perform database operations.

## Article Model

Collection: `articles`

Model file: `src/models/Article.js`

### Schema

| Field       | Type     | Validation                                    |
| ----------- | -------- | --------------------------------------------- |
| \_id        | ObjectId | Generated automatically                       |
| id          | Number   | Required, positive safe integer, unique index |
| title       | String   | Required, trimmed, 3-200 characters           |
| description | String   | Required, trimmed, 5-500 characters           |
| content     | String   | Required, trimmed, 10-20000 characters        |
| author      | String   | Required, trimmed, 2-100 characters           |
| category    | String   | Required, trimmed, 2-100 characters           |
| createdAt   | Date     | Automatically generated                       |
| updatedAt   | Date     | Automatically maintained                      |

### Indexes

| Index                       | Purpose                       |
| --------------------------- | ----------------------------- |
| \_id                        | Default MongoDB primary index |
| id                          | Unique article identifier     |
| category                    | Category filtering            |
| author                      | Author filtering              |
| createdAt                   | Sorting by creation date      |
| title, description, content | Text search index             |

## BenchmarkArticle Model

Collection: `benchmark_articles`

Model file: `src/models/BenchmarkArticle.js`

### Schema

| Field     | Type     | Validation                                    |
| --------- | -------- | --------------------------------------------- |
| \_id      | ObjectId | Generated automatically                       |
| id        | Number   | Required, positive safe integer, unique index |
| title     | String   | Required, trimmed, maximum 200 characters     |
| content   | String   | Required, non-blank, maximum 20000 characters |
| author    | String   | Required, trimmed, maximum 100 characters     |
| category  | String   | Required, trimmed, maximum 100 characters     |
| createdAt | Date     | Automatically generated                       |
| updatedAt | Date     | Automatically maintained                      |

Content whitespace is preserved to ensure accurate
benchmark content-length calculations.

### Indexes

| Index | Purpose                                             |
| ----- | --------------------------------------------------- |
| \_id  | Default MongoDB primary index and benchmark sorting |
| id    | Unique benchmark article identifier                 |

## Shared Schema Options

- Explicit collection names.
- Automatic timestamps.
- Version key disabled.
- Strict mode rejects unknown fields.

## Validation

Mongoose validates documents before supported write
operations.

Mongoose may cast compatible values to schema types.

Bulk update operations do not automatically perform
complete document validation. Benchmark seed documents
are therefore explicitly validated before bulk upserts.

The unique option defines a MongoDB unique index.
It is not a Mongoose document validator.

## Authentication

Authentication accounts are currently stored in memory
and are not part of the MongoDB collections.

## Compatibility

The existing collection names and document identifiers
are preserved.

No destructive database migration is required.
