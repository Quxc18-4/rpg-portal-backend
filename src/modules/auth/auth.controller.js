const authService = require('./auth.service');
const ApiResponse = require('../../utils/apiResponse.util');

class AuthController {
  async login(req, res, next) {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return ApiResponse.error(res, 'MISSING_CREDENTIALS', 400);
      }
      const result = await authService.loginWithInGameAccount(username, password);
      return ApiResponse.success(res, result, 'LOGIN_SUCCESS');
    } catch (error) {
      next(error);
    }
  }

  discordRedirect(req, res) {
    return res.redirect(authService.getDiscordAuthUrl());
  }

  async discordCallback(req, res, next) {
    try {
      const { code } = req.query;
      if (!code) return ApiResponse.error(res, 'MISSING_DISCORD_CODE', 400);

      const result = await authService.handleDiscordCallback(code);
      return ApiResponse.success(res, result);
    } catch (error) {
      next(error);
    }
  }

  async linkDiscord(req, res, next) {
    try {
      const result = await authService.linkDiscordAccount(req.body);
      return ApiResponse.success(res, result, 'DISCORD_LINK_SUCCESS');
    } catch (error) {
      next(error);
    }
  }
  async register(req, res, next) {
    try {
      const { username, email, password } = req.body;
      if (!username || !password) {
        return ApiResponse.error(res, 'MISSING_CREDENTIALS', 400);
      }
      const result = await authService.registerAccount({ username, email, password });
      return ApiResponse.success(res, result, 'REGISTER_SUCCESS');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();