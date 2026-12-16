FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

FROM base AS build
WORKDIR /app
COPY . /app

RUN corepack enable
RUN apk add --no-cache python3 alpine-sdk

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile

RUN pnpm deploy --filter=@imput/cobalt-api --prod /prod/api

FROM base AS api
WORKDIR /app

COPY --from=build --chown=node:node /prod/api /app

# Cobalt's version-info package reads these three Git metadata files at runtime.
# Render's Docker build context does not include the .git directory.
RUN mkdir -p /app/.git/logs \
    && printf 'ref: refs/heads/main\\n' > /app/.git/HEAD \
    && printf '[remote "origin"]\\n\\turl = https://github.com/Arvexlabs/cobalt.git\\n\\tfetch = +refs/heads/*:refs/remotes/origin/*\\n' > /app/.git/config \
    && printf '0000000000000000000000000000000000000000 9d9dd1a379eb4b8b8a3d2824cc1a5c8e68bf7133 Docker Build <build@videovex.download> 0 +0000\\tcommit: Build metadata\\n' > /app/.git/logs/HEAD

USER node

EXPOSE 9000
CMD [ "node", "src/cobalt" ]
