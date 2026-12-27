import { describe, it } from "node:test";
import assert from "node:assert/strict";

import fs from "node:fs";
import path from "node:path";

import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

const srcDirectory = path.join(projectRoot, "src");

// Collect JavaScript source files.

function getJavaScriptFiles(directory) {
    const entries = fs.readdirSync(directory, {
        withFileTypes: true,
    });

    const files = [];

    for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            files.push(...getJavaScriptFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith(".js")) {
            files.push(fullPath);
        }
    }

    return files;
}

// Read application source files.

const sourceFiles = [
    path.join(projectRoot, "server.js"),
    ...getJavaScriptFiles(srcDirectory),
].map((file) => ({
    name: path.relative(projectRoot, file).replaceAll("\\", "/"),

    content: fs.readFileSync(file, "utf8"),
}));

// Read package configuration.

const packageJson = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
);

// Architecture validation helper.

function assertNoDirectAccess(pattern) {
    const violations = sourceFiles
        .filter(({ content }) => pattern.test(content))
        .map(({ name }) => name);

    assert.deepEqual(
        violations,
        [],
        `Forbidden database access found in: ${violations.join(", ")}`,
    );
}

describe("Mongoose Architecture", () => {
    it("Uses Mongoose as a direct dependency", () => {
        assert.ok(
            packageJson.dependencies?.mongoose,
            "Mongoose must be installed",
        );
    });

    it("Does not declare MongoDB Driver as a direct dependency", () => {
        assert.equal(packageJson.dependencies?.mongodb, undefined);

        assert.equal(packageJson.devDependencies?.mongodb, undefined);
    });

    it("Does not import MongoDB Driver or MongoClient directly", () => {
        assertNoDirectAccess(
            /\b(?:from|import)\s*["']mongodb(?:\/[^"']*)?["']|\b(?:require|import)\s*\(\s*["']mongodb(?:\/[^"']*)?["']|\bMongoClient\b/,
        );
    });

    it("Does not access collections through native collection methods", () => {
        assertNoDirectAccess(/\.\s*collection\s*\(/);
    });

    it("Does not bypass Mongoose through Model.collection", () => {
        assertNoDirectAccess(
            /\.\s*collection\b(?!\s*\.\s*(?:name|collectionName)\b)/,
        );
    });

    it("Does not use native cursor toArray operations", () => {
        assertNoDirectAccess(/\.\s*toArray\s*\(/);
    });

    it("Does not access the underlying MongoDB client directly", () => {
        assertNoDirectAccess(
            /\.\s*getClient\s*\(|\bmongoose\s*\.\s*mongo\b|\bconnection\s*\.\s*client\b/,
        );
    });

    it("Allows native database access only for the health check", () => {
        const violations = [];

        for (const file of sourceFiles) {
            let content = file.content;

            // Administrative health checks are not
            // application document operations.

            if (file.name === "src/services/systemService.js") {
                content = content
                    .replace(/!\s*connection\s*\.\s*db\b/g, "")
                    .replace(
                        /await\s+connection\s*\.\s*db\s*\.\s*admin\s*\(\s*\)\s*\.\s*ping\s*\(\s*\)/g,
                        "",
                    )
                    .replace(
                        /await\s+connection\s*\.\s*db\s*\.\s*admin\s*\(\s*\)\s*\.\s*command\s*\(\s*\{\s*ping\s*:\s*1\s*,?\s*\}\s*,\s*\{\s*timeoutMS\s*:\s*2000\s*,?\s*\}\s*,?\s*\)/g,
                        "",
                    );
            }

            if (/\bconnection\s*\.\s*db\b/.test(content)) {
                violations.push(file.name);
            }
        }

        assert.deepEqual(
            violations,
            [],
            `Unexpected native database access: ${violations.join(", ")}`,
        );
    });
});
