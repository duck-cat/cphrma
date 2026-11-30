// Signup and login are reachable before the JWT middleware.
const router = require("express").Router();
const { signup, login } = require("../controller/auth");

router.post("/signup", signup);
router.post("/login", login);

module.exports = router;
