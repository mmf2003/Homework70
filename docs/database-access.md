# Database Access Architecture

## Overview

Homework70 uses Mongoose ODM as the primary
database access layer.

The application preserves its existing Express MVC
architecture while using Mongoose models to
interact with MongoDB documents.

## Architecture

Request → Route → Controller → Service → Mongoose Model → MongoDB

## Models

| Model            | Collection         |
| ---------------- | ------------------ |
| Article          | articles           |
| BenchmarkArticle | benchmark_articles |

## Service Operations

### Article Service

- find()
- findOne()
- countDocuments()
- distinct()
- select()
- sort()
- skip()
- limit()
- lean()
- exec()

### Article CRUD Service

- insertOne()
- insertMany()
- updateOne()
- updateMany()
- replaceOne()
- deleteOne()
- deleteMany()

Update and replacement operations use validators
where required.

### Cursor Service

The application uses Mongoose QueryCursor
for incremental document processing.

Documents can be streamed without loading
the entire collection into JavaScript memory.

### Analytics Service

Statistical operations use Mongoose aggregate()
and MongoDB aggregation pipelines.

### Performance Benchmark Service

The benchmark compares three Mongoose-based methods:

1. Array processing using lean().exec().
2. Cursor processing using lean().cursor().
3. Aggregation processing using aggregate().

All three methods preserve the existing benchmark
response format and performance metrics.

### Seed Scripts

Seed operations use Mongoose models and explicitly
validate generated documents.

Bulk operations are performed through bulkWrite().

## Connection Management

Database connections are managed using:

- mongoose.connect()
- mongoose.disconnect()

The connection URI is configured through the
MONGODB_URI environment variable.

## Health Monitoring

The system health service uses the administrative
MongoDB ping command to verify server availability.

This diagnostic command does not read or modify
application documents.

All application collection operations use
Mongoose models.

## Native Driver

MongoDB Node.js Driver may be installed as a
transitive dependency of Mongoose.

The application does not import or use the driver
directly for collection operations.

## Architecture Tests

The mongooseArchitecture.test.js file verifies
the database access architecture and detects common
direct MongoDB Driver operations.

## Compatibility

Existing routes, authentication, database collection
names, responses, and application interfaces are
preserved.

Legacy in-memory demonstration routes and accounts
remain independent of MongoDB collections.
