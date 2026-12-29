module.exports = {
  apps: [{
    name: 'apiaberta-fundos-eu',
    script: 'src/index.js',
    instances: 1,
    env: {
      NODE_ENV: 'production',
      PORT: 3021,
      MONGO_URI: 'mongodb://localhost:27017/apiaberta-fundos-eu'
    },
    watch: false,
    autorestart: true,
    max_restarts: 10,
    restart_delay: 5000
  }]
}
