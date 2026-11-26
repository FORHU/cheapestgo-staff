# syntax=docker/dockerfile:1

# Next inlines every NEXT_PUBLIC_* at BUILD time, not at run time. Setting one in the
# container's environment changes nothing — it has to arrive here, as a build arg.
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL=/api/v2
ARG NEXT_PUBLIC_ADMIN_HOST
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_ADMIN_HOST=$NEXT_PUBLIC_ADMIN_HOST
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && addgroup -S app && adduser -S app -G app

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./

USER app
EXPOSE 3100
# API_ORIGIN is read at request time, so it belongs in the container's environment and NOT
# in the image — it names an internal address that must not reach the browser bundle.
CMD ["node_modules/.bin/next", "start", "--port", "3100"]
