FROM node:20-alpine
WORKDIR /app
COPY package.json index.js manifest.json ./
ENTRYPOINT ["node", "/app/index.js"]
