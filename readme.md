pm2 start index.js --name fastify-app --watch
pm2 logs fastify-app
pm2 stop [name]
pm2 status

pm2 flush -> Clear Logs

pm2 rotation -> to avoid long files

sh entrypoint.sh
pm2-runtime start index.js



