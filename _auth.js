// Optional shared password. If APP_PASSWORD is set in Vercel env vars,
// every /api call (except /api/config) must send it in the x-app-password header.
module.exports = function authorized(req, res) {
  const pw = process.env.APP_PASSWORD;
  if (!pw || req.headers["x-app-password"] === pw) return true;
  res.status(401).send("Wrong or missing password");
  return false;
};
