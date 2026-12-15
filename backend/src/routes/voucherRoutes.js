const router = require("express").Router();
const auth = require("../middlewares/requireAuth");
const authorize = require("../middlewares/authorize");
const controller = require("../controllers/voucherController");

router.post("/validate", auth, authorize("CUSTOMER"), controller.validate);
module.exports = router;
