FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@11.16.0
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /home/node/app
COPY --chown=node:node . .
USER node
RUN pnpm install --frozen-lockfile && mkdir -p data/seed && pnpm db:download && pnpm build
ENV NODE_ENV=production HOST=127.0.0.1 WEB_ORIGIN=https://dev09ai-craveos.hf.space
EXPOSE 7860
ENTRYPOINT ["/usr/bin/tini","-g","--","bash","start.sh"]
