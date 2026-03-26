module.exports = {
  apps: [{
    name: 'lier_game',
    script: 'server/index.ts',
    interpreter: './node_modules/.bin/tsx',
    env: {
      NODE_ENV: 'production',
    },
  }],
};
