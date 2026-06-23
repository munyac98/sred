const target = process.env.PROXY_TARGET || "http://localhost:3000";

module.exports = {
  "/api": { target, secure: false },
  "/sync": { target, secure: false },
  "/auth": { target, secure: false },
};
