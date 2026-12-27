# Homework70 — Mongoose ODM & MongoDB Refactoring

## Project Overview

Homework70 is an Express.js application that demonstrates
the refactoring of MongoDB data access operations to
Mongoose ODM.

The project extends previous homework assignments by
introducing improved data schemas, document validation,
model-based database operations, integration testing,
and a dedicated Mongoose Dashboard.

Existing application functionality has been preserved,
including CRUD operations, analytics, cursor streaming,
performance benchmarking, authentication, and authorization.

## Technologies

| Technology          | Purpose                      |
| ------------------- | ---------------------------- |
| Node.js             | JavaScript runtime           |
| Express.js          | Web server and routing       |
| Mongoose            | MongoDB Object Data Modeling |
| MongoDB Atlas       | Cloud database               |
| MongoDB 8.0         | Local database               |
| EJS / Pug           | Server-side templates        |
| Passport.js         | Authentication               |
| bcryptjs            | Password hashing             |
| Docker              | Containerization             |
| Docker Compose      | Multi-container environments |
| Node.js Test Runner | Automated testing            |
| Supertest           | HTTP integration testing     |

## Homework Objectives

- Configure Mongoose and MongoDB Atlas connectivity.
- Define Mongoose models for application collections.
- Implement schema validation and database indexes.
- Replace direct MongoDB Driver collection operations.
- Preserve existing application functionality.
- Implement an additional data visualization route.
- Test database operations against a real MongoDB instance.
- Document installation, configuration, and API endpoints.

## Main Features

- Mongoose-based database operations.
- Article and BenchmarkArticle models.
- Schema validation and unique indexes.
- CRUD and bulk operations.
- Search, filtering, sorting, and pagination.
- Field projection.
- Cursor-based document processing.
- CSV, JSON, and NDJSON streaming.
- Aggregation-based analytics.
- Performance benchmarking.
- Mongoose Dashboard.
- Session-based authentication.
- Administrator-only database modifications.
- Light and dark themes.
- Local and Atlas Docker environments.
- Automated and integration testing.

## Project Architecture

The application follows the MVC architecture.

```text
HTTP Request
     |
Express Router
     |
Controller
     |
Service
     |
Mongoose Model
     |
MongoDB Database
```

Controllers handle HTTP requests and responses.

Services implement application logic and database
operations.

Mongoose models define the structure and validation
rules of database documents.

## Project Structure

```text
Homework70/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── data/
│   ├── middleware/
│   ├── models/
│   │   ├── Article.js
│   │   ├── BenchmarkArticle.js
│   │   └── authModel.js
│   ├── routes/
│   ├── seeds/
│   ├── services/
│   │   ├── articleService.js
│   │   ├── articleCrudService.js
│   │   ├── articleCursorService.js
│   │   ├── articleAnalyticsService.js
│   │   ├── articleBenchmarkService.js
│   │   └── mongooseDashboardService.js
│   ├── utils/
│   └── app.js
├── public/
│   ├── css/
│   └── js/
├── views/
│   ├── ejs/
│   └── pug/
├── tests/
├── integration/
│   └── mongoose.integration.js
├── docs/
│   ├── mongoose-models.md
│   └── database-access.md
├── .env.example
├── .dockerignore
├── .gitignore
├── Dockerfile
├── compose.yaml
├── compose.atlas.yaml
├── package.json
├── package-lock.json
├── server.js
└── README.md
```

## Prerequisites

- Node.js 22.13 or newer.
- npm.
- Git.
- MongoDB Atlas account for cloud database access.
- Docker Desktop and Docker Compose for containerized
  execution and local integration testing.

Node.js 24 is used inside the Docker image.

## Installation

Clone the project repository and navigate to its directory.

```bash
cd Homework70
npm ci
```

Create a local `.env` file from `.env.example`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

On Linux or macOS:

```bash
cp .env.example .env
```

Do not overwrite an existing `.env` file containing
your configuration.

## Environment Configuration

Configure the following environment variables:

```env
PORT=3000
NODE_ENV=development

SESSION_SECRET=your_unique_random_session_secret
SESSION_MAX_AGE=604800000

ADMIN_NAME=Administrator
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_admin_password

MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/homework70?retryWrites=true&w=majority
```

Replace all placeholders with your actual settings.

### Environment Variables

| Variable         | Description                                     |
| ---------------- | ----------------------------------------------- |
| PORT             | Express server port                             |
| NODE_ENV         | Application environment                         |
| SESSION_SECRET   | Session signing secret                          |
| SESSION_MAX_AGE  | Session lifetime in milliseconds                |
| ADMIN_NAME       | Initial administrator name                      |
| ADMIN_EMAIL      | Initial administrator email                     |
| ADMIN_PASSWORD   | Initial administrator password                  |
| MONGODB_URI      | MongoDB connection URI                          |
| MONGODB_TEST_URI | Dedicated local integration-test connection URI |

The session secret must contain at least 32 characters.

The administrator password must contain at least
12 characters and no more than 72 bytes.

Never commit real credentials or the `.env` file
to GitHub.

## MongoDB Atlas Configuration

1. Create an account at https://cloud.mongodb.com/.
2. Create or select a MongoDB cluster.
3. Create a database user with appropriate permissions.
4. Add your current IP address to the network access list.
5. Obtain the connection string using the Connect option.
6. Configure the MONGODB_URI environment variable.
7. Use `homework70` as the application database name.

Special characters in database credentials must be
properly URL-encoded in the connection URI.

The database and collections are initialized when
Mongoose creates collections or stores documents.

## Database Connection

The connection is managed in:

```text
src/config/database.js
```

The application uses:

```javascript
await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
});
```

Database disconnection is performed using:

```javascript
await mongoose.disconnect();
```

Connection configuration validates the presence and
protocol of the MongoDB URI.

Both local MongoDB connections and MongoDB Atlas
connections are supported.

## Database Models

Database name:

```text
homework70
```

| Model            | Collection         | Purpose                     |
| ---------------- | ------------------ | --------------------------- |
| Article          | articles           | Main application articles   |
| BenchmarkArticle | benchmark_articles | Performance testing dataset |

### Article Schema

| Field       | Type     | Validation                                    |
| ----------- | -------- | --------------------------------------------- |
| \_id        | ObjectId | Automatically generated                       |
| id          | Number   | Required, positive safe integer, unique index |
| title       | String   | Required, 3-200 characters                    |
| description | String   | Required, 5-500 characters                    |
| content     | String   | Required, 10-20000 characters                 |
| author      | String   | Required, 2-100 characters                    |
| category    | String   | Required, 2-100 characters                    |
| createdAt   | Date     | Automatically generated                       |
| updatedAt   | Date     | Automatically maintained                      |

String fields are trimmed during model validation
and normalization.

### BenchmarkArticle Schema

| Field     | Type     | Validation                                    |
| --------- | -------- | --------------------------------------------- |
| \_id      | ObjectId | Automatically generated                       |
| id        | Number   | Required, positive safe integer, unique index |
| title     | String   | Required, maximum 200 characters              |
| content   | String   | Required, non-blank, maximum 20000 characters |
| author    | String   | Required, maximum 100 characters              |
| category  | String   | Required, maximum 100 characters              |
| createdAt | Date     | Automatically generated                       |
| updatedAt | Date     | Automatically maintained                      |

Benchmark content whitespace is preserved to ensure
accurate content-length calculations.

### Schema Options

Both models use:

- Explicit collection names.
- Automatic timestamps.
- Strict schema mode.
- Disabled version key.
- Required field validation.
- Custom numeric validation.

### Database Indexes

The Article schema defines the following indexes:

| Index                       | Purpose                       |
| --------------------------- | ----------------------------- |
| \_id                        | Default MongoDB primary index |
| id                          | Unique article identifier     |
| category                    | Category filtering            |
| author                      | Author filtering              |
| createdAt                   | Creation date sorting         |
| title, description, content | Text search index             |

The BenchmarkArticle schema uses the default `_id`
index and a unique index on the `id` field.

The `unique` schema option creates a MongoDB unique
index. It is not a Mongoose document validator.

Additional model documentation is available in:

- [Mongoose Models](docs/mongoose-models.md)
- [Database Access Architecture](docs/database-access.md)

## Running the Application

Seed the main articles collection:

```bash
npm run seed:articles
```

Generate benchmark documents:

```bash
npm run seed:benchmark -- 10000
```

Start the application:

```bash
npm start
```

Development mode with automatic restart:

```bash
npm run dev
```

Application URL:

```text
http://localhost:3000
```

## Mongoose Dashboard

The new Mongoose Dashboard demonstrates model-based
database access and schema configuration.

### HTML Route

```http
GET /database/mongoose
```

Open:

```text
http://localhost:3000/database/mongoose
```

The dashboard displays:

- Installed Mongoose version.
- Number of registered application data models.
- Total document count.
- Collection names.
- Schema fields and field types.
- Required fields.
- Validation rules.
- Schema options.
- Declared indexes and the default MongoDB `_id` index.
- Sample documents retrieved through Mongoose.

The dashboard displays schema index definitions rather
than independently inspecting all deployed database indexes.

### JSON API Route

```http
GET /database/api/mongoose
```

Example abbreviated response:

```json
{
    "success": true,
    "source": "Mongoose",
    "data": {
        "odm": "Mongoose",
        "totalModels": 2,
        "totalDocuments": 10003
    }
}
```

The actual response also includes the installed
Mongoose version, model details, fields, indexes,
schema options, and sample documents.

Document counts depend on the current database contents.

## Article API

| Method | Route                       | Description              |
| ------ | --------------------------- | ------------------------ |
| GET    | /database/api/articles      | Retrieve articles        |
| GET    | /database/api/articles/:id  | Retrieve one article     |
| POST   | /database/api/articles      | Create an article        |
| POST   | /database/api/articles/bulk | Create multiple articles |
| PATCH  | /database/api/articles/:id  | Update an article        |
| PATCH  | /database/api/articles/bulk | Update multiple articles |
| PUT    | /database/api/articles/:id  | Replace an article       |
| DELETE | /database/api/articles/:id  | Delete an article        |
| DELETE | /database/api/articles/bulk | Delete multiple articles |

Database write operations require administrator
authorization and JSON content.

### Search and Filtering

Example:

```http
GET /database/api/articles?search=Node&category=Backend
```

### Sorting and Pagination

Example:

```http
GET /database/api/articles?sort=id_asc&page=1&limit=6
```

### Field Projection

Example:

```http
GET /database/api/articles?fields=id,title,author
```

## CRUD Operations Through Mongoose

### Create

```javascript
const article = await Article.insertOne(data);
```

### Read

```javascript
const articles = await Article.find().sort({ id: 1 }).lean().exec();
```

### Update

```javascript
await Article.updateOne(
    { id: 1 },
    { $set: { title: "Updated Article" } },
    { runValidators: true },
).exec();
```

### Delete

```javascript
await Article.deleteOne({ id: 1 }).exec();
```

## Cursor and Export API

| Method | Route                            | Description                    |
| ------ | -------------------------------- | ------------------------------ |
| GET    | /database/api/cursor/articles    | NDJSON document streaming      |
| GET    | /database/api/cursor/count       | Cursor-based document counting |
| GET    | /database/api/cursor/export/json | Streaming JSON export          |
| GET    | /database/api/cursor/export/csv  | Streaming CSV export           |

Mongoose QueryCursor allows documents to be processed
incrementally instead of loading the entire result set
into application memory.

Example:

```javascript
const cursor = Article.find({}).lean().cursor();

try {
    for await (const article of cursor) {
        // Process article.
    }
} finally {
    await cursor.close();
}
```

## Analytics API

| Method | Route                              |
| ------ | ---------------------------------- |
| GET    | /database/api/analytics/summary    |
| GET    | /database/api/analytics/categories |
| GET    | /database/api/analytics/authors    |
| GET    | /database/api/analytics/content    |
| GET    | /database/api/analytics/dashboard  |

Analytics operations use Mongoose aggregation
pipelines.

The analytics interface is available at:

```text
/database/analytics
```

## Performance Benchmark

The Performance Benchmark compares three different
Mongoose data processing methods.

### Array Processing

```javascript
const documents = await BenchmarkArticle.find({}).lean().exec();
```

This method loads matching documents into an array.

### Cursor Processing

```javascript
const cursor = BenchmarkArticle.find({}).batchSize(1000).lean().cursor();
```

This method processes documents incrementally.

### Aggregation Processing

```javascript
const result = await BenchmarkArticle.aggregate(pipeline)
    .allowDiskUse(true)
    .exec();
```

This method executes calculations inside MongoDB.

### Benchmark Metrics

- Execution time.
- Documents processed.
- Documents per second.
- Heap memory usage.
- Sampled peak heap memory increase.
- Resident set size.
- Total content length.
- Average content length.
- Result consistency.

Start the benchmark-enabled application:

```bash
npm run start:benchmark
```

Open the administrator-only benchmark page:

```text
/database/benchmark
```

### Example Benchmark Results

The following results were observed during a
10,000-document MongoDB Atlas benchmark run.

| Metric                          |     Array |   Cursor | Aggregation |
| ------------------------------- | --------: | -------: | ----------: |
| Documents processed             |     10000 |    10000 |       10000 |
| Execution time (ms)             | 24076.568 |    45028 |     828.234 |
| Sampled peak heap increase (MB) |     49.01 |   17.503 |        0.27 |
| Total content length            |  12246000 | 12246000 |    12246000 |
| Average content length          |    1224.6 |   1224.6 |      1224.6 |

All three methods returned matching statistical results.

In this particular run, aggregation was approximately
29 times faster than array processing.

Performance results depend on the dataset, network
latency, hardware, and database configuration.

## Docker Development Environment

The project supports two separate Docker environments.

### Local MongoDB

Start Docker Desktop and run:

```bash
npm run docker:dev
```

The local environment contains:

- Express application container.
- MongoDB 8.0 container.
- Persistent MongoDB data volume.
- Development hot reload.
- Application and database health checks.

Seed local MongoDB articles:

```bash
docker compose exec app npm run seed:articles
```

Generate local benchmark documents:

```bash
docker compose exec app npm run seed:benchmark -- 1000
```

Local application URL:

```text
http://localhost:3000
```

Stop the containers:

```bash
npm run docker:dev:down
```

Persistent data remains available unless Docker
volumes are explicitly removed.

### MongoDB Atlas Environment

Ensure that the `.env` file contains a valid Atlas URI.

Start the Atlas-connected application:

```bash
npm run docker:atlas
```

This environment contains the Express application
container without a local MongoDB container.

Atlas application URL:

```text
http://localhost:3003
```

View logs:

```bash
npm run docker:atlas:logs
```

Stop the environment:

```bash
npm run docker:atlas:down
```

Both environments are intended for local development
and demonstration.

If a host port is already occupied, change the
published port in the corresponding Compose file.
The internal Express container port remains 3000.

## Health Monitoring

| Route              | Purpose                           |
| ------------------ | --------------------------------- |
| /health            | Express server health             |
| /ready             | Application and MongoDB readiness |
| /system            | Administrator system dashboard    |
| /api/system/status | Administrator system status API   |

The MongoDB administrative ping command is used
only for connection health monitoring.

Application collection operations are performed
through Mongoose models.

Docker application health checks use the `/ready`
endpoint.

## Authentication and Authorization

The application implements Passport.js authentication
and role-based authorization.

- User registration.
- User login and logout.
- Password hashing using bcryptjs.
- Session-based authentication.
- Administrator initialization.
- Protected routes.
- Administrator-only database modifications.
- Administrator-only performance benchmarking.

Authentication accounts and sessions are currently
stored in memory. They are not MongoDB data models,
and they are not persistent across server restarts.

## Automated Testing

Run the regular test suite:

```bash
npm test
```

Run code coverage:

```bash
npm run test:coverage
```

Test application behavior inside Docker:

```bash
docker compose exec -T app npm test
```

The automated tests cover:

- Database connection configuration.
- Mongoose schemas and validation.
- Model indexes.
- CRUD operations.
- Bulk operations.
- Error handling.
- Filtering, sorting, and pagination.
- Field projection.
- Cursor streaming.
- Aggregation pipelines.
- Performance benchmarking.
- Mongoose Dashboard.
- Authentication and authorization.
- Docker configuration.
- Theme switching.
- Database access architecture.

## Real Database Integration Tests

The integration suite uses a dedicated local MongoDB
server and does not access the application Atlas database.

Start the temporary test container:

```powershell
docker run -d --rm --name homework70-integration-mongodb -p 127.0.0.1:27019:27017 mongo:8.0
```

Wait for MongoDB to become available:

```powershell
docker exec homework70-integration-mongodb mongosh --quiet --eval "db.adminCommand({ping:1})"
```

Configure the test URI:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27019"
```

Run integration tests:

```powershell
npm run test:integration
```

The integration suite verifies:

- Real database connectivity.
- Actual database indexes.
- Document creation and retrieval.
- Duplicate identifier protection.
- Schema validation.
- Updates and replacements.
- Bulk operations and deletion.
- Filtering and pagination.
- Field projection.
- Real Mongoose cursors.
- Aggregation calculations.
- Benchmark consistency.
- Dashboard API and HTML rendering.
- Protected database write operations.

Each integration test run creates a uniquely named
temporary database and removes it after testing.

Stop the test container:

```powershell
docker stop homework70-integration-mongodb
```

Remove the temporary environment variable:

```powershell
Remove-Item Env:MONGODB_TEST_URI
```

## Database Access Refactoring

The native MongoDB Driver is no longer used directly
for application collection operations.

| Previous Approach  | Mongoose Approach      |
| ------------------ | ---------------------- |
| db.collection()    | Mongoose Model         |
| Native find()      | Model.find()           |
| toArray()          | lean().exec()          |
| Native cursor      | Mongoose QueryCursor   |
| Native aggregation | Model.aggregate()      |
| Native count       | Model.countDocuments() |

Architecture tests verify that application source files
do not use common native collection access patterns.

MongoDB Node.js Driver remains an internal transitive
dependency of Mongoose.

## Security

- Environment-based database credentials.
- Password hashing.
- Role-based authorization.
- Session security configuration.
- Schema validation.
- Unique database indexes.
- Input and query validation.
- Safe theme redirects.
- Restricted database write operations.
- Isolated integration test databases.
- Separate application and benchmark collections.
- Prevention of simultaneous benchmarks within
  one application process.

## Available Commands

| Command                   | Description                                  |
| ------------------------- | -------------------------------------------- |
| npm ci                    | Install locked dependencies                  |
| npm start                 | Start the server                             |
| npm run dev               | Start development mode                       |
| npm run seed:articles     | Seed initial articles                        |
| npm run seed:benchmark    | Generate benchmark documents                 |
| npm run start:benchmark   | Start server with garbage collection support |
| npm test                  | Run regular automated tests                  |
| npm run test:coverage     | Generate code coverage report                |
| npm run test:integration  | Run real MongoDB integration tests           |
| npm run docker:dev        | Start local Docker environment               |
| npm run docker:dev:down   | Stop local Docker environment                |
| npm run docker:atlas      | Start Atlas-connected Docker environment     |
| npm run docker:atlas:down | Stop Atlas environment                       |
| npm run docker:atlas:logs | View Atlas container logs                    |

## Conclusion

Homework70 demonstrates the use of Mongoose ODM
to improve the structure, validation, and maintainability
of MongoDB-based Express applications.

Application database operations use Mongoose models,
while schema validation, indexes, documented APIs,
automated testing, and integration testing improve
reliability and maintainability.

The Mongoose Dashboard provides a practical
demonstration of data schemas and database content,
and Docker Compose supports reproducible local
and Atlas-connected environments.

## Author

Alexandr

GitHub: https://github.com/mmf2003
