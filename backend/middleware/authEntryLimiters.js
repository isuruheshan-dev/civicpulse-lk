const {limiter,accountLimiter}=require('./rateLimits');
module.exports={
  loginLimiter:limiter('login-ip',15),
  loginAccountLimiter:accountLimiter('login-account',10),
  registerLimiter:limiter('register-ip',6),
  registerAccountLimiter:accountLimiter('register-account',5)
};
