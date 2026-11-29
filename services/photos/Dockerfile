FROM python:3.12-slim-bookworm

WORKDIR /app

# wget: Compose healthcheck. upgrade: pull Debian security fixes the base
# image lags on (libpcre2, libpam, libzstd, ...) so Trivy HIGH stays clean.
RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends wget \
    && rm -rf /var/lib/apt/lists/* \
    && addgroup --system app \
    && adduser --system --ingroup app app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

USER app
EXPOSE 8070
ENV PORT=8070

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
