export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(message = 'Resource not found') {
  return new ApiError(404, 'not_found', message);
}

export function badRequest(message, details = null) {
  return new ApiError(400, 'bad_request', message, details);
}

export function forbidden(message = 'Admin PIN is required') {
  return new ApiError(403, 'forbidden', message);
}
