export function failureMiddleware(req, res, next) {
  if (req.method !== "POST" && req.method !== "PATCH" && req.method !== "DELETE") {
    return next();
  }

  const forceFailure = req.get("X-Simulate-Failure") === "true";
  const rate = Number(process.env.FAILURE_RATE ?? 0);
  const randomFailure = Number.isFinite(rate) && rate > 0 && Math.random() < rate;

  if (forceFailure || randomFailure) {
    return res.status(503).json({
      error: "Temporary server error while saving changes. Changes were rolled back.",
    });
  }

  return next();
}
