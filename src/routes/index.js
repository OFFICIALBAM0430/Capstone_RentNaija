const express = require("express");
const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const adminRoutes = require("./admin.routes");
const propertyRoutes = require("./property.routes");
const listerProfileRoutes = require("./lister-profile.routes");

const router = express.Router();
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/admin", adminRoutes);
router.use("/properties", propertyRoutes);
router.use("/lister-profiles", listerProfileRoutes);
module.exports = router;
