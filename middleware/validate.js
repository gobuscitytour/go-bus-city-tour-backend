import { ApiError } from '../utils/http.js';
import { zodDetails } from './error.js';

// validate({ body, query, params }) – parses with zod and replaces req.body / req.validatedQuery.
// (Express 5 makes req.query a getter, so parsed query values live on req.validatedQuery.)
export function validate(schemas) {
  return (req, _res, next) => {
    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        return next(new ApiError(400, 'validation_error', 'Some fields are missing or invalid', zodDetails(result.error)));
      }
      if (part === 'query') req.validatedQuery = result.data;
      else if (part === 'params') req.validatedParams = result.data;
      else req.body = result.data;
    }
    next();
  };
}
