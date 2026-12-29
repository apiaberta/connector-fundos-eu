module.exports = {
  apps: [{
    name: 'apiaberta-fundos-eu',
    script: 'src/index.js',
    node_args: '--max-old-space-size=320',
    instances: 1,
    env: {
      NODE_ENV: 'production',
      PORT: 3022,
      MONGO_URI: 'mongodb://localhost:27017/apiaberta-fundos-eu'
    },
    watch: false,
    autorestart: true,
    max_restarts: 10,
    restart_delay: 5000
  }]
}
