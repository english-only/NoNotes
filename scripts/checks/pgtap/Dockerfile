FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    postgresql-16 postgresql-16-pgtap postgresql-contrib ca-certificates \
    && rm -rf /var/lib/apt/lists/*
