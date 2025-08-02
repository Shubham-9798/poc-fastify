#!/bin/bash

echo "POC FASTIFY RUNNING!!"

# ENV
NODE_ENV=developmen

# Pass Node Version
# nvm use 20

# pm2 start index.js --name fastify-app --watch

pm2 start ecosystem.config.js --env development --watch

