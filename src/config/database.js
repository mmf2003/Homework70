import mongoose from "mongoose";

function getDatabaseUri() {
    const uri = process.env.MONGODB_URI?.trim();

    if (!uri) {
        throw new Error("MONGODB_URI is not defined.");
    }

    if (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://")) {
        throw new Error("Invalid MONGODB_URI protocol.");
    }

    return uri;
}

// Connect to MongoDB using Mongoose.
export async function connectDatabase() {
    const uri = getDatabaseUri();

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB connected successfully.");
    console.log(`Database: ${mongoose.connection.name}`);

    return mongoose.connection;
}

// Disconnect from MongoDB.
export async function disconnectDatabase() {
    await mongoose.disconnect();

    console.log("MongoDB disconnected.");
}
