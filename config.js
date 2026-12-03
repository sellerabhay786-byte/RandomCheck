// Tells the browser which features this deployment has.
module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    rembgServer: !!process.env.REMBG_API_URL, // true -> use your own rembg server
    password: !!process.env.APP_PASSWORD,     // true -> ask for the password
  });
};
