import { getMongooseDashboard } from "../services/mongooseDashboardService.js";

// HTML Dashboard.

export async function renderMongooseDashboard(req, res) {
    try {
        const dashboard = await getMongooseDashboard();

        return res.render("ejs/mongooseDashboard.ejs", {
            dashboard,
        });
    } catch (error) {
        console.error("Failed to load Mongoose dashboard:", error.name);

        return res.status(500).render("ejs/databaseError.ejs", {
            status: 500,
            message: "Failed to load Mongoose dashboard.",
        });
    }
}

// JSON API.

export async function getMongooseDashboardApi(req, res, next) {
    try {
        const dashboard = await getMongooseDashboard();

        res.setHeader("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            source: "Mongoose",
            data: dashboard,
        });
    } catch (error) {
        return next(error);
    }
}
