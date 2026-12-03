/**
 * Middleware validasi Zod.
 *
 * Pemakaian:
 *   validate({ body: schema, params: idParamSchema })
 *
 * Hasil parse ditempatkan kembali ke req.body / req.params agar controller
 * menerima data yang sudah bersih dan terkoersi (mis. "5" -> 5).
 * req.query TIDAK di-assign karena di Express 5 property tersebut read-only.
 */
function validate(schemas) {
  return (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body ?? {});
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { validate };
