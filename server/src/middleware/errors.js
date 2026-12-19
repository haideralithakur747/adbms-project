export function notFound(req, res) {
  res.status(404).json({ message: 'The requested endpoint was not found.' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'A record with that value already exists.' });
  }
  if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ message: 'This record is being used and cannot be deleted.' });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ message: 'The selected related record does not exist.' });
  }
  if (error.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({ message: error.sqlMessage || 'The record does not meet the required constraints.' });
  }
  if (error.code === 'ER_SIGNAL_EXCEPTION') {
    return res.status(400).json({ message: error.sqlMessage || 'The requested operation could not be completed.' });
  }
  console.error(error);
  res.status(500).json({ message: 'An unexpected server error occurred.' });
}
