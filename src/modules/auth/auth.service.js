const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const authRepo = require('./auth.repository');
const PlayerAccount = require('../../models/PlayerAccount.model');
const { AppError } = require('../../utils/error.util');

class AuthService {
  signToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
  }

  hashPassword(rawPassword) {
    return crypto
      .createHash('sha256')
      .update(String(rawPassword), 'utf8')
      .digest('base64');
  }

  verifyPassword(rawPassword, storedPassword) {
    if (!storedPassword) return false;
    return this.hashPassword(rawPassword) === storedPassword;
  }

  // Sinh chuẩn Offline UUIDv3 của PaperMC: UUID.nameUUIDFromBytes("OfflinePlayer:" + name)
  generateOfflineUuid(playerName) {
    const md5 = crypto
      .createHash('md5')
      .update(`OfflinePlayer:${playerName}`, 'utf8')
      .digest();
    md5[6] = (md5[6] & 0x0f) | 0x30;
    md5[8] = (md5[8] & 0x3f) | 0x80;
    const hex = md5.toString('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  async buildUserSessionPayload(uuid, fallbackUsername = 'Player') {
    const [account, webAccount] = await Promise.all([
      PlayerAccount.findById(uuid).lean(),
      authRepo.findOrCreateWebAccount(uuid, fallbackUsername),
    ]);

    const username = account?.playerName || webAccount?.username || fallbackUsername;
    const role = webAccount?.role || 'USER';
    const vipState = PlayerAccount.resolveAccountVipState(account);

    const token = this.signToken({ uuid, username, role });

    return {
      token,
      user: {
        uuid,
        username,
        email: account?.email || null,
        role,
        ...vipState,
      },
    };
  }

  async registerAccount({ username, email, password }) {
    const cleanUsername = String(username || '').trim();
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;

    if (!/^[a-zA-Z0-9_]{3,16}$/.test(cleanUsername)) {
      throw new AppError('INVALID_USERNAME_FORMAT', 400);
    }

    if (!password || String(password).length < 6) {
      throw new AppError('PASSWORD_TOO_SHORT', 400);
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AppError('INVALID_EMAIL_FORMAT', 400);
    }

    const existingAccount = await authRepo.findInGameAccountByUsername(cleanUsername);
    if (existingAccount && existingAccount.password) {
      throw new AppError('USERNAME_ALREADY_EXISTS', 409);
    }

    if (cleanEmail) {
      const emailOwner = await authRepo.findInGameAccountByEmail(cleanEmail);
      if (emailOwner && (!existingAccount || emailOwner._id !== existingAccount._id)) {
        throw new AppError('EMAIL_ALREADY_EXISTS', 409);
      }
    }

    const uuid = existingAccount?._id || this.generateOfflineUuid(cleanUsername);
    const hashedPassword = this.hashPassword(password);

    await authRepo.createOrUpdateInGameAccount({
      uuid,
      playerName: existingAccount?.playerName || cleanUsername,
      password: hashedPassword,
      email: cleanEmail,
    });

    return this.buildUserSessionPayload(uuid, existingAccount?.playerName || cleanUsername);
  }

  async loginWithInGameAccount(username, password) {
    const account = await authRepo.findInGameAccountByUsername(username);
    if (!account) {
      throw AppError.unauthorized('ACCOUNT_NOT_FOUND');
    }

    const isMatch = this.verifyPassword(password, account.password);
    if (!isMatch) {
      throw AppError.unauthorized('INCORRECT_PASSWORD');
    }

    return this.buildUserSessionPayload(account._id, account.playerName);
  }

  getDiscordAuthUrl() {
    if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_REDIRECT_URI) {
      throw new AppError('DISCORD_OAUTH_NOT_CONFIGURED', 503);
    }

    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      redirect_uri: process.env.DISCORD_REDIRECT_URI,
      response_type: 'code',
      scope: 'identify',
    });
    return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
  }

  async handleDiscordCallback(code) {
    const tokenRes = await axios.post(
      'https://discord.com/api/oauth2/token',
      new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const userRes = await axios.get('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenRes.data.access_token}` },
    });

    const discordUser = userRes.data;
    const linked = await authRepo.findWebAccountByDiscordId(discordUser.id);

    if (!linked) {
      // Chưa liên kết -> trả về thông tin Discord để Frontend hiện form nhập user/pass in-game 1 lần
      return {
        isLinked: false,
        role: 'GUEST',
        discordProfile: {
          discordId: discordUser.id,
          discordUsername: discordUser.username,
          discordAvatar: discordUser.avatar,
        },
      };
    }

    const session = await this.buildUserSessionPayload(linked.uuid, linked.username);
    return {
      isLinked: true,
      ...session,
    };
  }

  async linkDiscordAccount({ username, password, discordId, discordUsername, discordAvatar }) {
    const { user } = await this.loginWithInGameAccount(username, password);
    await authRepo.linkDiscordToUuid({
      uuid: user.uuid,
      username: user.username,
      discordId,
      discordUsername,
      discordAvatar,
    });

    return this.buildUserSessionPayload(user.uuid, user.username);
  }
}

module.exports = new AuthService();