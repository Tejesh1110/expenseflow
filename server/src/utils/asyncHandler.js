/**
 * Wraps an async Express handler and forwards rejections to centralized error middleware.
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
