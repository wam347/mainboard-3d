FROM node:22-alpine
WORKDIR /app
COPY server/ ./server/
COPY site/ ./site/
COPY handbuch/ *.pdf ./handbuch/
ENV PORT=8080 \
    DB_PATH=/data/mainboard3d.db \
    SITE_DIR=/app/site \
    NODE_ENV=production
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/server.js"]
