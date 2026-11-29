const crypto = require('crypto');

const generateRefreshToken = () => {
    const refreshToken = crypto.randomBytes(64).toString('hex');

    const tokenHash = crypto
            .createHash('sha256')
            .update(refreshToken)
            .digest('hex')

            return {
                refreshToken,
                tokenHash
            }
};

module.exports = generateRefreshToken;