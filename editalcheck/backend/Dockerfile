FROM python:3.13-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-por \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY pyproject.toml ./
COPY src ./src
RUN pip install --no-cache-dir .

RUN useradd --create-home app && mkdir -p /data && chown app /data
USER app

EXPOSE 8000
# O reranker é opcional: sem rede para baixá-lo, o sistema sobe e avisa que está sem ele.
CMD ["sh", "-c", "editalcheck migrar && (editalcheck baixar-reranker || echo 'Seguindo sem reranker') && exec uvicorn editalcheck.api.main:app --host 0.0.0.0 --port 8000"]
