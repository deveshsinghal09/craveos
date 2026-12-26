FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tini ca-certificates curl && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@11.16.0
ENV NEXT_TELEMETRY_DISABLED=1
RUN install -d -o 1000 -g 1000 /home/node/app
WORKDIR /home/node/app
COPY --chown=1000:1000 . .
USER 1000:1000
ENV HOME=/home/node
RUN pnpm install --frozen-lockfile --network-concurrency=4 --child-concurrency=2
RUN mkdir -p data/seed && pnpm db:download
RUN RAYON_NUM_THREADS=2 pnpm build
ENV NODE_ENV=production HOST=127.0.0.1 WEB_ORIGIN=https://dev09ai-craveos.hf.space
EXPOSE 7860
ENTRYPOINT ["/usr/bin/tini","-g","--","bash","start.sh"]
