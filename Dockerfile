FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["npm", "start"]
