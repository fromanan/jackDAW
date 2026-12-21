ARG BASE_IMAGE=jackdaw/studio-dev:dev
FROM ${BASE_IMAGE}
COPY --chown=node:node seed/ /opt/seed/
