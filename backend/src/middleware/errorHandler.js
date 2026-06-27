const errorHandler = (err, req, res, next) => {
  console.error('--- ERROR LOGGED ---');
  console.error(err.stack || err.message || err);
  console.error('--------------------');
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
};

module.exports = errorHandler;
